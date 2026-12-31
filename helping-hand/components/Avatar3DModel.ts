import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { makeArm } from './AvatarArms';
import type { Sculpt } from '../lib/avatarConfig';
import * as THREE from 'three';
import type { AvatarConfig } from './Avatar';
import { garment, sleevelessTop, tailor, footwear, cord, applyGarmentMaterial } from './AvatarWardrobe';
import { electricGuitar, trailPack, powerPack, mountedSwords, backMount, BACK_PANEL_Z } from './AvatarGear';
import { lips, eyeMaterial, buildEyes, buildEyebrowPair } from './AvatarFace';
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
} from './AvatarAnatomy';
import {
  resolveEffectiveGarments,
  attachExtraAccessory,
  attachWristAccessory,
  attachBagAccessory,
} from './AvatarOutfits';

/* ─────────────────────────── TUNABLE CONSTANTS ─────────────────────────── */

import { EYE_Y, HEAD, faceFrame, faceSurface, buildSkullGeometry } from './AvatarSkull';
export { buildSkullGeometry } from './AvatarSkull';
export const HEAD_LOCAL_Y = BASE_HEAD_LOCAL_Y;
export const BODY_OFFSET_Y = BASE_BODY_OFFSET_Y; // torso/bodyGroup offset relative to hipGroup
export const PEDESTAL_TOP_Y = ANAT_PEDESTAL_TOP_Y; // exact top surface of pedestal deck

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

/** Compute warm slightly-shaded tone derived from a skin hex color (great for noses & lip/ear accents). */
export function getShadedSkinColor(skinHex: string, darkenAmount = 0.14, warmShift = 0.04): THREE.Color {
  const c = new THREE.Color(skinHex || '#f0c4a0');
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(
    Math.max(0, hsl.h - warmShift * 0.25),
    THREE.MathUtils.clamp(hsl.s + 0.08, 0, 1),
    THREE.MathUtils.clamp(hsl.l - darkenAmount, 0.08, 0.92),
  );
  return c;
}

/* ───────────────────────────── HELPER FUNCTIONS ───────────────────────────── */

/** Free GPU memory of an object and everything inside it (preserving shared cached textures). */
export function disposeObject(root: THREE.Object3D) {
  const disposed = new Set<THREE.Material | THREE.BufferGeometry>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (o instanceof THREE.InstancedMesh) o.dispose();
    if (mesh.geometry && !disposed.has(mesh.geometry)) {
      disposed.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    const disposeMat = (m: THREE.Material) => {
      if (disposed.has(m)) return;
      disposed.add(m);
      if ('map' in m && m.map instanceof THREE.Texture && !m.map.userData?.shared) m.map.dispose();
      if ('bumpMap' in m && m.bumpMap instanceof THREE.Texture && !m.bumpMap.userData?.shared)
        m.bumpMap.dispose();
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

export function tube(a: THREE.Vector3, b: THREE.Vector3, radius: number, mat: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), 10), mat);
  mesh.position.copy(a).lerp(b, 0.5);
  mesh.quaternion.setFromUnitVectors(Y_AXIS, b.clone().sub(a).normalize());
  return mesh;
}

export const unitSphere = (w = 24, h = 18) => new THREE.SphereGeometry(1, w, h);

export function hairCap(mat: THREE.Material, hairlineY = HAIRLINE_Y, thickness = HAIR_THICKNESS) {
  const radii = HEAD;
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

export function buildHair(
  group: THREE.Group,
  style: string,
  color: string,
  accentColor = '#06b6d4',
  cfg?: AvatarConfig,
) {
  clearGroup(group);
  group.userData.height = 1.1;
  if (style === 'bald') return;

  const { skullPoint } = faceFrame(cfg);
  sculptHair(
    group,
    style,
    color,
    accentColor,
    (polar, az, lift) => skullPoint(polar, az, lift).pos,
    cfg?.hairHighlight,
    cfg?.accessory,
    cfg?.backGear,
  );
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
    const a = (i * Math.PI) / 5;
    const r = radius * (i % 2 ? 0.55 : 1);
    return new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r);
  });
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(points), {
    depth: radius * 0.25,
    bevelThickness: radius * 0.14,
    bevelSize: radius * 0.09,
    bevelSegments: 4,
  });
  return new THREE.Mesh(geo, mat);
}

export function buildAccessory(
  group: THREE.Group,
  accessory: string,
  toneColor: string,
  outfitColor = DEFAULT_OUTFIT_COLOR,
  cfg?: AvatarConfig,
) {
  const fullHair = ['curly', 'afro'].includes(cfg?.hairStyle || '');
  const thickHair = fullHair || ['long', 'bob', 'waves', 'dreads'].includes(cfg?.hairStyle || '');
  const { radii, placeOnFace, skullPoint, headSurfaceZ, earX } = faceFrame(cfg);
  group.position.set(0, 0, 0);
  group.scale.setScalar(1);
  if (accessory === 'headphones') {
    const extra = fullHair ? 0.21 : thickHair ? 0.105 : 0.015;
    group.scale.set(radii.rx / HEAD.rx + extra, radii.ry / HEAD.ry + extra, 1);
  }
  if (
    ['crown', 'tiara', 'catears', 'samurai', 'horns', 'antennas', 'hairbow', 'fedora'].includes(accessory)
  ) {
    group.position.y =
      radii.ry -
      HEAD.ry +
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

  const gold = new THREE.MeshStandardMaterial({ color: 0xe7b264, roughness: 0.29, metalness: 0.62 });
  const pearl = new THREE.MeshStandardMaterial({ color: 0xfff4e6, roughness: 0.23, metalness: 0.15 });
  switch (accessory) {
    case 'starclips': {
      for (const [polar, az, size] of [
        [53, 47, 0.143],
        [62, 61, 0.089],
      ]) {
        const p = skullPoint(
          polar,
          az,
          fullHair ? (cfg?.hairStyle === 'afro' ? 0.608 : 0.34) : cfg?.hairStyle === 'bald' ? 0.02 : 0.196,
        );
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
        pivot.position.set(side * (earX + 0.024), -0.158, 0.054);
        const stud = new THREE.Mesh(unitSphere(14, 10), pearl);
        stud.scale.setScalar(0.045);
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.117, 0.016, 10, 36), gold);
        hoop.scale.y = 1.24;
        hoop.position.y = -0.15;
        hoop.rotation.y = side * 0.52;
        const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.058), accentMat);
        drop.position.y = -0.302;
        drop.scale.y = 1.38;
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
        emissive: isSun ? 0x3e5470 : 0x000000,
        emissiveIntensity: isSun ? 0.12 : 0,
        roughness: 0.08,
        metalness: isSun ? 0.65 : 0.1,
        transparent: true,
        opacity: isSun ? 0.94 : 0.14,
        depthWrite: false,
      });
      const rimGeo = new THREE.TorusGeometry(0.238, isSun ? 0.027 : 0.017, 10, 48);
      const lensGeo = new THREE.CircleGeometry(0.236, 48);

      // Derive the bridge and temples from the actual rotated rim endpoints.
      const ends: THREE.Vector3[] = [];
      for (const side of [-1, 1]) {
        const lens = new THREE.Group();
        lens.add(new THREE.Mesh(rimGeo, frameMat), new THREE.Mesh(lensGeo, lensMat));
        lens.scale.set(isSun ? 1.14 : 1.035, isSun ? 0.83 : 0.94, 1);
        const x = side * 0.339;
        lens.position.set(x, EYE_Y, headSurfaceZ(x, EYE_Y) + 0.135);
        lens.rotation.y = side * 0.307;
        lens.updateMatrix();
        group.add(lens);
        ends.push(new THREE.Vector3(-side * 0.226, 0.04, 0).applyMatrix4(lens.matrix));
        const a = new THREE.Vector3(0.23 * side, 0, 0).applyMatrix4(lens.matrix);
        const b = new THREE.Vector3((earX + 0.052) * side, 0.06, 0.435);
        const c = new THREE.Vector3((radii.rx + 0.045) * side, 0.08, 0.0);
        group.add(tube(a, b, 0.014, gold), tube(b, c, 0.016, frameMat));
      }
      cord(group, [ends[0], new THREE.Vector3(0, 0.072, ends[0].z + 0.023), ends[1]], 0.016, gold);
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
      const shieldGeo = new THREE.CylinderGeometry(
        1.06,
        1.06,
        0.36,
        40,
        1,
        true,
        -Math.PI * 0.42,
        Math.PI * 0.84,
      );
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
      const geo = new THREE.TorusGeometry(0.948, 0.072, 16, 48);
      geo.rotateX(Math.PI / 2);
      const band = new THREE.Mesh(geo, accentMat);
      band.position.y = 0.44;
      band.rotation.x = HAIR_TILT;
      group.add(band);

      // Metal hero plate on forehead
      const plate = new THREE.Mesh(new RoundedBoxGeometry(0.325, 0.15, 0.06, 3, 0.03), darkMetal);
      plate.position.set(0, 0.556, 0.998);
      const pin = star(0.056, gold);
      pin.position.set(0, 0.556, 1.032);
      group.add(pin);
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
      const visor = new THREE.Mesh(visorGeo, darkMetal);
      visor.position.set(0, 0.412, 0.78);
      visor.rotation.x = 0.105;
      const patch = star(0.123, pearl);
      patch.position.set(0, 0.669, 0.848);
      patch.rotation.x = -0.52;
      group.add(patch);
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
      const cuffMat = new THREE.MeshStandardMaterial({
        color: outfitColor,
        roughness: 0.78,
        metalness: 0.05,
      });
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.99, 0.13, 14, 48), cuffMat);
      cuff.rotation.x = Math.PI / 2 + HAIR_TILT;
      cuff.position.set(0, 0.42, 0.01);
      group.add(cuff);

      // Cozy pom-pom on top
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.216, 20, 16), cuffMat);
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

        const cushion = new THREE.Mesh(
          new THREE.TorusGeometry(0.27, 0.08, 12, 24),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 }),
        );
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
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }),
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
      const maskGeo = new THREE.PlaneGeometry(1, 1, 36, 12);
      const maskMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.28,
        metalness: 0.78,
        side: THREE.DoubleSide,
      });
      const mask = new THREE.Mesh(maskGeo, maskMat);
      const pos = maskGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i) * 2,
          v = pos.getY(i) + 0.5;
        const x = (u * (0.54 + v * 0.215) * radii.rx) / 0.87;
        const y = THREE.MathUtils.lerp(-0.685 + 0.36 * u * u, -0.079 - 0.091 * Math.sin(u * Math.PI) ** 2, v);
        pos.setXYZ(i, x, y, headSurfaceZ(x, y) + 0.058);
      }
      maskGeo.computeVertexNormals();
      group.add(mask);

      // Center angular nose-bridge shield
      const bridge = new THREE.Mesh(new RoundedBoxGeometry(0.29, 0.145, 0.076, 3, 0.034), darkMetal);
      placeOnFace(bridge, 0, -0.21, 0.094);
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
      const strapGeo = new THREE.TorusGeometry(0.958, 0.068, 12, 48);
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
          new THREE.MeshStandardMaterial({
            color: toneColor,
            emissive: toneColor,
            emissiveIntensity: 0.55,
            roughness: 0.08,
            metalness: 0.5,
          }),
        );
        glass.position.z = 0.08;
        goggle.add(barrel, ring, glass);
        goggle.position.set(x, 0.606, 0.99);
        goggle.rotation.set(-0.19, x * 0.82, 0);
        group.add(goggle);
      });
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.06), brassMat);
      bridge.position.set(0, 0.61, 1.034);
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
      bowGroup.position.set(0.49, 0.895, 0.75);
      bowGroup.rotation.set(-0.39, 0.43, -0.39);
      bowGroup.scale.setScalar(1.17);
      const bowMat = new THREE.MeshStandardMaterial({ color: toneColor, roughness: 0.45 });
      for (const s of [-1, 1]) {
        const loop = new THREE.Mesh(new THREE.SphereGeometry(0.18, 18, 14), bowMat);
        loop.scale.set(1.35, 0.72, 0.42);
        loop.position.x = s * 0.2;
        loop.rotation.z = s * 0.18;
        bowGroup.add(loop);
        const tail = new THREE.Mesh(new RoundedBoxGeometry(0.097, 0.29, 0.046, 3, 0.02), bowMat);
        tail.position.set(s * 0.08, -0.16, 0);
        tail.rotation.z = s * 0.35;
        bowGroup.add(tail);
      }
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), pearl);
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
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.9, 0.56, 36), hatMat);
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
        const crest = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 16, 0.055, 8, false),
          new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.9 }),
        );
        group.add(crest);
      });
      break;
    }
  }
  // Cache the top edge in head space so headwear stays inside the camera crop.
  group.updateMatrix();
  const bounds = new THREE.Box3();
  for (const child of group.children) {
    child.updateMatrix();
    if (child instanceof THREE.Mesh) {
      child.geometry.computeBoundingBox();
      bounds.union(child.geometry.boundingBox.clone().applyMatrix4(child.matrix));
    }
  }
  group.userData.height = bounds.isEmpty() ? 0 : bounds.applyMatrix4(group.matrix).max.y;
}

/* ────────────────────────── EXPRESSIONS ───────────────────────────── */

export function buildExpression(group: THREE.Group, cfg: AvatarConfig) {
  clearGroup(group);
  const surface = faceSurface(cfg);
  lips(group, cfg.expression || 'happy', surface, cfg);
  buildEyebrowPair(group, surface, cfg);
}

export function fitEyes(parts: AvatarParts, cfg: AvatarConfig) {
  buildEyes(parts.eyes, parts.eyeMat, cfg.eyeStyle, EYE_Y, faceSurface(cfg), Boolean(cfg.eyeliner), cfg);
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
  handAccessory = 'none',
  sculpt?: Sculpt,
  bagAccessory = 'none',
): ArmRig {
  clearGroup(group);

  const profile = getBodyProfile(bodyStyle, sculpt);
  applyGarmentMaterial(outfitMat, clothingStyle);

  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.36, metalness: 0.35 });
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.24, metalness: 0.82 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.86 });

  const blouse =
    clothingStyle === 'blouse' || clothingStyle === 'puff_blouse' || clothingStyle === 'floral_blouse';
  const isShortSleeve =
    ['crop', 'fitted', 'saree'].includes(clothingStyle) ||
    blouse ||
    clothingStyle === 'tshirt' ||
    clothingStyle === 'graphic_tee' ||
    clothingStyle === 'jersey';
  const tank = clothingStyle === 'tank' || clothingStyle === 'halter';
  const isSleeveless = tank || clothingStyle === 'vest';
  const loose = [
    'hoodie',
    'bomber',
    'sweater',
    'windbreaker',
    'jacket',
    'cardigan',
    'leather_jacket',
  ].includes(clothingStyle);

  // Smooth sculpted neck flaring gently into trapezius/shoulders; upper end sits cleanly inside jaw.
  const neckProfile = [
    [0.345, 0.9],
    [0.288, 0.96],
    [0.215, 1.025],
    [0.188, 1.115],
    [0.195, 1.255],
    [0.245, 1.38],
    [0, 1.4],
  ];
  const neck = new THREE.Mesh(
    new THREE.LatheGeometry(
      neckProfile.map(([r, y]) => new THREE.Vector2(r, y)),
      32,
    ),
    skinMat,
  );
  neck.name = 'neck';
  neck.position.z = -0.025;
  group.add(neck);

  if (tank) {
    sleevelessTop(group, clothingStyle === 'halter', outfitMat, toneMat, skinMat);
  } else {
    const cloth = outfitMat.clone();
    cloth.vertexColors = true;
    applyGarmentMaterial(cloth, clothingStyle);
    const crop = clothingStyle === 'crop';
    garment(group, cloth, crop ? 0.28 : 0);
    if (crop) {
      const midriff = new THREE.Mesh(
        new THREE.LatheGeometry(
          [
            [-0.01, 0.503],
            [0.14, 0.49],
            [0.24, 0.482],
            [0.3, 0.49],
          ].map(([y, r]) => new THREE.Vector2(r, y)),
          36,
        ),
        skinMat,
      );
      midriff.scale.z = 0.75;
      group.add(midriff);
    }
  }

  // Waist hem ribbing
  const hem = new THREE.Mesh(
    new THREE.TorusGeometry(0.505, tank ? 0.03 : 0.052, 10, 48),
    clothingStyle === 'armor' ? darkMat : outfitMat,
  );
  hem.scale.set(1.06, 0.78, 1.0);
  hem.rotation.x = Math.PI / 2;
  hem.position.y = clothingStyle === 'crop' ? 0.3 : 0.04;
  if (!tank) group.add(hem);
  const piping = new THREE.Mesh(new THREE.TorusGeometry(tank ? 0.535 : 0.55, 0.013, 8, 48), toneMat);
  piping.scale.copy(hem.scale);
  piping.rotation.x = Math.PI / 2;
  piping.position.y = clothingStyle === 'crop' ? 0.29 : tank ? 0.06 : 0.031;
  if (!tank) group.add(piping);

  // Sculpted anatomical arms with natural bicep -> elbow -> tapered forearm -> wrist -> 5-finger hand!
  const arm = (side: -1 | 1) =>
    makeArm(
      side,
      profile,
      clothingStyle,
      loose,
      isShortSleeve,
      isSleeveless,
      blouse,
      skinMat,
      outfitMat,
      clothingStyle === 'tux' ? lightMat : toneMat,
      darkMat,
    );
  const left = arm(-1),
    right = arm(1);
  group.add(left.shoulder, right.shoulder);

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
      [0.32, 0.2].forEach((py, i) => {
        const ab = new THREE.Mesh(new THREE.BoxGeometry(0.54 - i * 0.06, 0.09, 0.13), darkMat);
        ab.position.set(0, py, 0.36);
        group.add(ab);
      });
      [left.shoulder, right.shoulder].forEach((pivot, idx) => {
        const side = idx === 0 ? -1 : 1;
        const pauldron = new THREE.Mesh(
          new THREE.SphereGeometry(0.21, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
          metalMat,
        );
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
    case 'saree':
    case 'blazer':
    case 'kurti':
    case 'indian_traditional':
    case 'dungarees':
      tailor(group, clothingStyle, outfitMat, toneMat, darkMat, lightMat, metalMat);
      break;

    case 'robe': {
      // Mystic draped mantle + rune gem clasp + diagonal sash + flared lower skirt trim
      const mantle = new THREE.Mesh(
        new THREE.ConeGeometry(0.76, 0.48, 32, 1, true),
        new THREE.MeshStandardMaterial({ color: toneMat.color, roughness: 0.45, side: THREE.DoubleSide }),
      );
      mantle.userData.syncColor = 'tone';
      mantle.position.set(0, 0.78, 0);
      group.add(mantle);

      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), ringMat);
      gem.position.set(0, 0.77, 0.48);
      group.add(gem);

      const sash = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.88, 0.1), toneMat);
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
        lapel.rotation.z = side * 0.3;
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

    case 'fitted':
    case 'crop':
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
        new THREE.MeshStandardMaterial({ color: outfitMat.color, roughness: 0.45, side: THREE.DoubleSide }),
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

      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.06), ringMat);
      buckle.position.set(0, 0.16, 0.42);
      group.add(buckle);

      // Draped rear & side coat tails extending below waist
      const tailGeo = new THREE.CylinderGeometry(
        0.54,
        0.68,
        0.52,
        24,
        1,
        true,
        Math.PI * 0.34,
        Math.PI * 1.32,
      );
      const tail = new THREE.Mesh(
        tailGeo,
        new THREE.MeshStandardMaterial({ color: outfitMat.color, roughness: 0.46, side: THREE.DoubleSide }),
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
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.72, 0.1), darkMat);
        strap.position.set(px, 0.56, 0.41);
        group.add(strap);

        const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.11), darkMat);
        pouch.position.set(px, 0.28, 0.43);
        group.add(pouch);

        const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.04), ringMat);
        clasp.position.set(px, 0.33, 0.49);
        group.add(clasp);
      });

      const centerBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.08), metalMat);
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
      obi.scale.set(1.07, 1.0, 0.8);
      obi.position.y = 0.16;
      group.add(obi);

      const obiCord = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.025, 10, 32), ringMat);
      obiCord.scale.set(1.07, 0.8, 1.0);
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
      hoodBack.scale.set(0.46, 0.2, 0.27);
      hoodBack.position.set(0, 0.9, -0.39);
      group.add(hoodBack);

      tailor(group, 'hoodie', outfitMat, toneMat, darkMat, lightMat, metalMat);
      break;
    }
  }

  const point = new THREE.Vector3();
  // Tailor the cloth, stitching and trims in the same rest space. Leave
  // joint frames orthonormal so elbow flexion cannot shear the wrist.
  for (const child of group.children) {
    if (child === left.shoulder || child === right.shoulder) continue;
    if (child === neck) {
      child.scale.set(0.62 * profile.neckRadius, profile.torso * 1.095, 0.63 * profile.neckRadius);
    } else if (child instanceof THREE.Mesh) {
      child.updateMatrix();
      const inverse = child.matrix.clone().invert();
      const p = child.geometry.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        point.fromBufferAttribute(p, i).applyMatrix4(child.matrix);
        const s = torsoScaleAt(point.y, profile, loose);
        point.x *= s.sx * 0.632;
        point.z *= (point.z >= 0 ? s.szFront : s.szBack) * 0.565;
        point.y *= profile.torso;
        point.applyMatrix4(inverse);
        p.setXYZ(i, point.x, point.y, point.z);
      }
      child.geometry.computeVertexNormals();
    } else {
      const s = torsoScaleAt(child.position.y, profile, loose);
      const sx = 0.632 * s.sx,
        sz = 0.565 * s.szFront;
      child.scale.multiply(new THREE.Vector3(sx, profile.torso, sz));
      child.position.multiply(new THREE.Vector3(sx, profile.torso, sz));
    }
  }
  const accent = '#' + toneMat.color.getHexString();
  attachExtraAccessory(group, extraAccessory, accent, profile);
  attachBagAccessory(group, bagAccessory, accent, profile);
  const sleeve =
    isShortSleeve || isSleeveless
      ? 0.7
      : loose
        ? 1.16
        : ['robe', 'kimono'].includes(clothingStyle)
          ? 1.75
          : 0.94;
  attachWristAccessory(
    left.forearm,
    right.forearm,
    handAccessory,
    accent,
    profile.lower,
    sleeve * profile.armThickness,
  );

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
  sculpt?: Sculpt,
): LegRig {
  clearGroup(pantsGroup);
  const profile = getBodyProfile(bodyStyle, sculpt);
  const hipWidth = profile.hipWidth;
  const hipDepth = profile.hipDepth;
  pantsGroup.scale.set(hipWidth * 0.645, 1, hipDepth * 0.505);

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

  const skirt = ['pleated', 'tiered', 'denim_skirt', 'long_skirt', 'evening', 'sundress', 'indian'].includes(
    pantsStyle,
  );
  const isBareLower = pantsStyle === 'shorts' || pantsStyle === 'cropped' || skirt;
  const isBaggy = pantsStyle === 'baggy' || pantsStyle === 'wide_jeans' || pantsStyle === 'palazzo';
  const isCargo = pantsStyle === 'cargo';
  const isGreaves = pantsStyle === 'greaves';
  const isSlacks = pantsStyle === 'slacks';
  const isJeans = pantsStyle === 'jeans' || pantsStyle === 'skinny_jeans' || pantsStyle === 'wide_jeans';

  // Sculpted pelvis / hip seat
  const pelvis = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        [0, -0.217],
        [0.117, -0.207],
        [0.203, -0.179],
        [0.371, -0.12],
        [0.468, -0.054],
        [0.49, 0.008],
        [0.48, 0.065],
        [0.427, 0.127],
        [0, 0.127],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      48,
    ),
    pantsMat,
  );
  pelvis.scale.set(1.04, 1.0, isJeans ? 0.89 : 0.815);
  pelvis.position.y = 0.076;
  if (!skirt) pantsGroup.add(pelvis);

  if (isJeans) {
    // A shaped waistband overlaps the tucked shirt and the seat. Follow the
    // front ellipse for pocket stitching and belt loops on every hip width.
    const band = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          [0.422, 0.049],
          [0.434, 0.049],
          [0.446, 0.032],
          [0.481, -0.016],
          [0.494, -0.044],
          [0.487, -0.05],
          [0.462, -0.05],
        ]
          .reverse()
          .map(([r, y]) => new THREE.Vector2(r, y)),
        48,
      ),
      pantsMat,
    );
    band.scale.z = 0.91;
    band.position.y = 0.169;
    pantsGroup.add(band);
    const thread = new THREE.MeshStandardMaterial({ color: 0xb7834d, roughness: 0.84 });
    const front = (x: number, y: number) => {
      const r = 0.495 - 0.061 * THREE.MathUtils.clamp((y - 0.12) / 0.098, 0, 1);
      return new THREE.Vector3(x, y, Math.sqrt(Math.max(0, r * r - x * x)) * 0.91 + 0.004);
    };
    for (const side of [-1, 1]) {
      cord(
        pantsGroup,
        [0.115, 0.155, 0.215].map((y) => front(side * 0.176, y)),
        0.016,
        pantsMat,
      );
      cord(
        pantsGroup,
        [
          [0.21, 0.148],
          [0.3, 0.125],
          [0.36, 0.116],
          [0.438, 0.115],
        ].map(([x, y]) => front(side * x, y)),
        0.004,
        thread,
      );
    }
    cord(
      pantsGroup,
      [
        front(0.035, 0.157),
        front(0.035, 0.124),
        new THREE.Vector3(0.033, 0.113, 0.4),
        new THREE.Vector3(0.024, 0.058, 0.402),
      ],
      0.005,
      thread,
    );
    const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.023, 20), metalMat);
    stud.rotation.x = Math.PI / 2;
    stud.position.copy(front(0, 0.178));
    pantsGroup.add(stud);
  } else if (isSlacks || isCargo || isBaggy) {
    const beltMat = isSlacks ? leatherMat : darkMat;
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.029, 10, 36), beltMat);
    belt.scale.set(1.04, 0.78, 1.0);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.161;
    pantsGroup.add(belt);

    const buckleMat = isSlacks ? goldMat : isCargo ? ringMat : metalMat;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.085, 0.05), buckleMat);
    buckle.position.set(0, 0.153, 0.377);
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

  const drape = pantsGroup.getObjectByName('skirt');
  if (drape) drape.scale.set(1.18, (profile.shin + profile.thigh + 0.11) / 1.18, 1.49);
  const makeShoe = (): THREE.Group => {
    const foot = new THREE.Group();
    foot.position.set(0, -profile.shin, 0);

    const upperMat = isSlacks
      ? leatherMat
      : isGreaves
        ? metalMat
        : isCargo
          ? darkMat
          : skirt
            ? darkMat
            : lightMat;
    const soleMat = isGreaves ? ringMat : isSlacks ? leatherMat : darkMat;
    const accentTrim = isSlacks ? goldMat : toneMat;

    if (isBareLower && !['flats', 'heels', 'sandals'].includes(shoeStyle)) {
      const sock = new THREE.Mesh(
        new THREE.CylinderGeometry(0.118, 0.112, skirt ? 0.22 : 0.15, 18),
        lightMat,
      );
      sock.position.y = skirt ? 0.07 : 0.04;
      foot.add(sock);

      const sockStripe = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.015, 8, 18), toneMat);
      sockStripe.rotation.x = Math.PI / 2;
      sockStripe.position.y = skirt ? 0.16 : 0.095;
      foot.add(sockStripe);
    }

    footwear(foot, shoeStyle, upperMat, soleMat, accentTrim, lightMat, darkMat, SHOE_SOLE_DROP, skinMat);
    return foot;
  };

  const makeLeg = (side: -1 | 1): { hip: THREE.Group; shin: THREE.Group; foot: THREE.Group } => {
    const hip = new THREE.Group();

    hip.position.set(side * HIP_X * THREE.MathUtils.lerp(0.96, hipWidth, 0.78), 0, 0);

    hip.userData.isLegPivot = true;

    const shin = new THREE.Group();
    shin.position.set(0, -profile.thigh, 0);
    hip.add(shin);

    dressLeg(
      hip,
      shin,
      side,
      pantsStyle,
      profile.thigh,
      profile.shin,
      pantsMat,
      skinMat,
      toneMat,
      ringMat,
      darkMat,
      metalMat,
      lightMat,
      shoeStyle,
      profile,
    );

    const foot = makeShoe();
    foot.scale.set(0.86, 0.97, 0.93);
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
  skinMat: THREE.MeshStandardMaterial,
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
  const solidAccent = new THREE.MeshStandardMaterial({
    color: toneColor,
    roughness: 0.4,
    metalness: 0.2,
    side: THREE.DoubleSide,
  });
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
      const geo = new THREE.ExtrudeGeometry(wing, { depth: 0.038, bevelSize: 0.018, bevelThickness: 0.014 });
      const glass = new THREE.MeshStandardMaterial({
        color: toneColor,
        emissive: toneColor,
        emissiveIntensity: 0.16,
        roughness: 0.32,
        transparent: true,
        opacity: 0.68,
      });
      for (const side of [-1, 1]) {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.31, -0.59, -0.82);
        pivot.name = side < 0 ? 'wingLeft' : 'wingRight';
        pivot.scale.x = side;
        pivot.add(new THREE.Mesh(geo, glass));
        const outline = wing.getPoints(24).map((p) => new THREE.Vector3(p.x, p.y, 0.025));
        pivot.add(
          new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outline), 120, 0.027, 8), glowMat),
        );
        for (const z of [-0.021, 0.06]) {
          for (const [x, y] of [
            [1.42, 1.08],
            [1.32, 0.35],
            [0.97, -0.64],
          ]) {
            cord(
              pivot,
              [
                new THREE.Vector3(0.02, 0, z),
                new THREE.Vector3(x * 0.54, y * 0.32, z),
                new THREE.Vector3(x, y, z),
              ],
              0.015,
              glowMat,
            );
          }
          for (const [x, y, r] of [
            [1.28, 0.82, 0.088],
            [1.17, 0.5, 0.049],
            [0.84, -0.46, 0.069],
          ]) {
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
      const capeGeo = new THREE.CylinderGeometry(
        0.62,
        1.05,
        1.55,
        24,
        6,
        true,
        Math.PI * 0.65,
        Math.PI * 0.7,
      );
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
        wingPivot.position.set(side * 0.36, -0.46, BACK_PANEL_Z);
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
          const blade = new THREE.Mesh(
            new THREE.ExtrudeGeometry(feather, {
              depth: 0.037,
              bevelThickness: 0.012,
              bevelSize: 0.012,
              bevelSegments: 3,
            }),
            glowMat,
          );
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
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.85 }),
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
        const a = (i * Math.PI) / 3;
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
        orb.position.set(Math.cos(angle) * radius, i % 2 === 0 ? 0.35 : -0.45, Math.sin(angle) * radius);

        const core = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
        orb.add(core);

        const shell = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 14, 12),
          new THREE.MeshBasicMaterial({ color: toneColor, transparent: true, opacity: 0.45 }),
        );
        orb.add(shell);

        if (haloTex) {
          const spriteMat = new THREE.SpriteMaterial({
            map: haloTex,
            color: toneColor,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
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
        new THREE.MeshBasicMaterial({ color: toneColor, transparent: true, opacity: 0.6 }),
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
  progress?: number;
  hold?: boolean;
  still?: boolean;
  expression?: string;
  celebrating?: boolean;
  celebrateProgress?: number; // 0..1 optional normalized progress for anticipation/jump/landing
  dancing?: boolean;
  pose?:
    | 'Idle'
    | 'Walk'
    | 'Run'
    | 'Wave'
    | 'Jump'
    | 'Celebrate'
    | 'Victory'
    | 'Determined'
    | 'Dance'
    | string;
  waving?: boolean;
  waveTime?: number;
  blinkOpen?: boolean;
  blinkAmount?: number; // 0 = fully open, 1 = fully closed (smooth curved blink)
  travelSpeed?: number; // 0 = idle, 0..1 = walk/run cycle intensity
  kick?: number; // -1 = backswing, 1 = follow-through
  lookX?: number; // -1..1 subtle pointer gaze tracking
  lookY?: number; // -1..1 subtle pointer gaze tracking
}

/** Update skull shape & chin sculpting dynamically without rebuilding the entire scene. */
export function updateAvatarHeadShape(parts: AvatarParts, cfg: AvatarConfig) {
  const headShape = cfg.headShape || 'oval';
  const chinStyle = cfg.chinStyle || 'soft';

  parts.skullMesh.geometry.dispose();
  parts.skullMesh.geometry = buildSkullGeometry(headShape, chinStyle, cfg);
  parts.skullMesh.scale.set(1, 1, 1);

  const { earX } = faceFrame(cfg);
  parts.leftEar.position.x = -earX;
  parts.rightEar.position.x = earX;
  fitEyes(parts, cfg);
  buildExpression(parts.expression, cfg);

  // Re-seat hair & accessories so glasses/visor/mask/headband match the sculpted head
  buildHair(parts.hair, cfg.hairStyle, cfg.hairColor, cfg.tone, cfg);
  buildAccessory(
    parts.accessory,
    cfg.accessory || 'none',
    cfg.tone,
    cfg.outfitColor || DEFAULT_OUTFIT_COLOR,
    cfg,
  );
}

/** Smoothly apply body height scale with exact pedestal ground contact. */
export function applyBodyHeight(parts: AvatarParts, bodyStyle?: string, sculpt?: Sculpt, gear?: string) {
  const profile = getBodyProfile(bodyStyle, sculpt);
  parts.bodyGroup.userData.headY =
    HEAD_LOCAL_Y + (profile.torso - 0.73) + BASE_HEAD_SCALE * (profile.headScale - 1);
  parts.headGroup.position.y = parts.bodyGroup.userData.headY;
  const size = BASE_HEAD_SCALE * profile.headScale;
  parts.headGroup.scale.set(size * 0.945, size, size * 0.96);
  // Align the mount with the back of the rib cage. The orbiting effects
  // and cape have their own clearance and don't use the harness.
  const mounted = gear && !['none', 'star', 'hoverdrone', 'haloRing', 'cape'].includes(gear);
  const depth = (mounted ? 0.52 : 0.61) * profile.chestDepth;
  const back = 0.24 * torsoScaleAt(0.6, profile).szBack;
  parts.backGear.position.set(0, 0.95 * profile.torso, mounted ? -back - BACK_PANEL_Z * depth : 0.04);
  parts.backGear.scale.set(0.605 * profile.shoulderWidth, profile.torso * 0.84, depth);
}

/** Shared articulated full-body skeletal animation used in Studio, Profile & 3D Journey Roadmap. */
export { animateAvatarParts } from './AvatarMotion';

export function buildAvatar(
  cfg: AvatarConfig,
  options: BuildAvatarOptions = { withPedestal: true },
): AvatarParts {
  const root = new THREE.Group();
  const { withPedestal = true, withHoverRing = false, withAura } = options;
  const showAura = withAura ?? withPedestal;

  /* ── Shared Materials ── */
  const toneMat = new THREE.MeshStandardMaterial({ color: cfg.tone, roughness: 0.28, metalness: 0.28 });
  const outfitMat = new THREE.MeshStandardMaterial({
    color: cfg.outfitColor || DEFAULT_OUTFIT_COLOR,
    roughness: 0.82,
    metalness: 0.01,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: cfg.pantsColor || DEFAULT_PANTS_COLOR,
    roughness: 0.88,
    metalness: 0.01,
  });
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

  let glowHover: THREE.Mesh | undefined;
  let floorGlowMat: THREE.MeshBasicMaterial | undefined;

  if (withPedestal) {
    // Sleek multi-tier holographic showcase pedestal (top deck sits EXACTLY at y = PEDESTAL_TOP_Y = -1.90)
    const outerBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.68, 1.96, 0.22, 64),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.28, metalness: 0.82 }),
    );
    outerBase.position.y = PEDESTAL_TOP_Y - 0.21;
    root.add(outerBase);

    const innerDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(1.46, 1.58, 0.1, 48),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.22, metalness: 0.72 }),
    );
    innerDeck.position.y = PEDESTAL_TOP_Y - 0.05;
    root.add(innerDeck);

    // Dual glowing neon trim rings
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.04, 16, 64), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = PEDESTAL_TOP_Y - 0.04;
    root.add(ring);

    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.14, 0.018, 10, 48),
      new THREE.MeshBasicMaterial({ color: cfg.tone, transparent: true, opacity: 0.55 }),
    );
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = PEDESTAL_TOP_Y + 0.005;
    root.add(innerRing);

    const contact = createGlowTexture('rgba(0,0,0,0.93)', 'rgba(0,0,0,0)');
    if (contact) {
      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.95, 1.38),
        new THREE.MeshBasicMaterial({ map: contact, color: 0x000000, transparent: true, depthWrite: false }),
      );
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
  buildAuraEffect(aura, showAura ? cfg.auraEffect || 'ring' : 'none', cfg.tone);

  /* ── Articulated Skeletal Hierarchy: root -> hipGroup -> (pants + legs) & bodyGroup -> (top + arms + neck + backGear + headGroup) ── */
  const profile = getBodyProfile(cfg.bodyStyle, cfg.sculpt);
  const eff = resolveEffectiveGarments(cfg);

  const hipGroup = new THREE.Group();
  hipGroup.position.y = PEDESTAL_TOP_Y + profile.thigh + profile.shin + SHOE_SOLE_DROP;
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
    cfg.sculpt,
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
    cfg.handAccessory || 'none',
    cfg.sculpt,
    cfg.bagAccessory,
  );

  /* ── Back Gear (parented to bodyGroup so it moves, twists & leans seamlessly with torso!) ── */
  const backGear = new THREE.Group();
  bodyGroup.add(backGear);
  buildBackGear(backGear, cfg.backGear || 'none', cfg.tone);

  /* ── Head (Sculpted Skull + Chin, calibrated stylized scale) ── */
  const headGroup = new THREE.Group();
  headGroup.position.y = HEAD_LOCAL_Y;
  headGroup.scale.setScalar(BASE_HEAD_SCALE * profile.headScale);
  bodyGroup.add(headGroup);

  const faceMat = skinMat.clone();
  faceMat.vertexColors = true;
  const skullMesh = new THREE.Mesh(buildSkullGeometry(cfg.headShape, cfg.chinStyle, cfg), faceMat);
  skullMesh.userData.syncColor = 'skin';
  headGroup.add(skullMesh);

  const { earX } = faceFrame(cfg);
  const earGeo = new THREE.SphereGeometry(0.205, 24, 18);
  const earRimGeo = new THREE.TorusGeometry(0.14, 0.032, 10, 22, Math.PI * 1.35);
  const earInnerGeo = new THREE.SphereGeometry(0.095, 14, 12);

  const makeEar = (side: -1 | 1) => {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.42, 1.05, 0.72);
    ear.position.set(side * earX, -0.02, -0.03);
    ear.rotation.z = side * 0.1;
    const rim = new THREE.Mesh(earRimGeo, skinMat);
    rim.rotation.y = Math.PI / 2;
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
  buildEyes(eyes, eyeMat, cfg.eyeStyle, EYE_Y, faceSurface(cfg), Boolean(cfg.eyeliner), cfg);

  const expression = new THREE.Group();
  headGroup.add(expression);
  buildExpression(expression, cfg);

  const hair = new THREE.Group();
  headGroup.add(hair);
  buildHair(hair, cfg.hairStyle, cfg.hairColor, cfg.tone, cfg);

  const accessory = new THREE.Group();
  headGroup.add(accessory);
  buildAccessory(accessory, cfg.accessory || 'none', cfg.tone, cfg.outfitColor || DEFAULT_OUTFIT_COLOR, cfg);

  const parts = {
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
  applyBodyHeight(parts, cfg.bodyStyle, cfg.sculpt, cfg.backGear);
  return parts;
}
