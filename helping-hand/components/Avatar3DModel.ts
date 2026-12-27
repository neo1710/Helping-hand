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

/** z of the head surface at (x, y). */
export const headSurfaceZ = (x: number, y: number) =>
  HEAD.rz * Math.sqrt(Math.max(0, 1 - (x / HEAD.rx) ** 2 - (y / HEAD.ry) ** 2));

/** Unit vector pointing straight out of the head at a surface point. */
export const headNormal = (x: number, y: number, z: number) =>
  new THREE.Vector3(x / HEAD.rx ** 2, y / HEAD.ry ** 2, z / HEAD.rz ** 2).normalize();

/** Stick an object onto the FRONT of the face at (x, y). */
export function placeOnFace(obj: THREE.Object3D, x: number, y: number, lift = 0) {
  const z = headSurfaceZ(x, y);
  const n = headNormal(x, y, z);
  obj.position.set(x, y, z).addScaledVector(n, lift);
  obj.quaternion.setFromUnitVectors(Z_AXIS, n);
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
  }
}

/* ─────────────────────────────── EXPRESSIONS ───────────────────────────── */

export function buildExpression(group: THREE.Group, expression: string, hairColor: string) {
  clearGroup(group);

  const browMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.55 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x3b231c, roughness: 0.4 });
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.28 });

  // Subtle cute blush on cheeks
  [-0.56, 0.56].forEach((x) => {
    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.14, 16), blushMat);
    blush.scale.set(1.25, 0.68, 1);
    placeOnFace(blush, x, -0.14, 0.008);
    group.add(blush);
  });

  // Tiny stylized nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.14 }));
  nose.scale.set(1.15, 0.72, 0.68);
  placeOnFace(nose, 0, -0.09, 0.02);
  group.add(nose);

  // Eyebrows helper
  const makeBrow = (x: number, y: number, rotZ: number, len = 0.24) => {
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, len, 6, 10), browMat);
    brow.rotation.z = Math.PI / 2 + rotZ;
    placeOnFace(brow, x, y, 0.025);
    group.add(brow);
  };

  switch (expression) {
    case 'determined': {
      makeBrow(-0.33, 0.3, -0.28);
      makeBrow(0.33, 0.3, 0.28);
      const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.22, 6, 10), mouthMat);
      mouth.rotation.z = Math.PI / 2 + 0.06;
      placeOnFace(mouth, 0, -0.28, 0.018);
      group.add(mouth);
      break;
    }

    case 'focused': {
      makeBrow(-0.32, 0.28, -0.35);
      makeBrow(0.32, 0.28, 0.35);
      const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.2, 6, 10), mouthMat);
      mouth.rotation.z = Math.PI / 2;
      placeOnFace(mouth, 0, -0.29, 0.018);
      group.add(mouth);
      break;
    }

    case 'chill': {
      makeBrow(-0.34, 0.29, 0.05);
      makeBrow(0.34, 0.29, -0.05);
      const mouthGeo = new THREE.TorusGeometry(0.11, 0.022, 8, 20, Math.PI * 0.7);
      mouthGeo.rotateZ(Math.PI * 1.15);
      const mouth = new THREE.Mesh(mouthGeo, mouthMat);
      placeOnFace(mouth, 0, -0.27, 0.015);
      group.add(mouth);
      break;
    }

    case 'confident': {
      makeBrow(-0.34, 0.29, -0.08);
      makeBrow(0.34, 0.35, 0.22);
      const mouthGeo = new THREE.TorusGeometry(0.14, 0.024, 8, 20, Math.PI * 0.78);
      mouthGeo.rotateZ(Math.PI * 1.24);
      const mouth = new THREE.Mesh(mouthGeo, mouthMat);
      placeOnFace(mouth, 0.04, -0.26, 0.015);
      group.add(mouth);
      break;
    }

    case 'excited': {
      makeBrow(-0.34, 0.37, 0.18);
      makeBrow(0.34, 0.37, -0.18);
      // Wide open cheerful grin
      const grin = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20, Math.PI, Math.PI), new THREE.MeshBasicMaterial({ color: 0xe11d48 }));
      placeOnFace(grin, 0, -0.24, 0.016);
      group.add(grin);
      const toothRim = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.26, 4, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      toothRim.rotation.z = Math.PI / 2;
      placeOnFace(toothRim, 0, -0.245, 0.022);
      group.add(toothRim);
      break;
    }

    default: {
      // 'happy'
      makeBrow(-0.34, 0.32, 0.08);
      makeBrow(0.34, 0.32, -0.08);
      const mouthGeo = new THREE.TorusGeometry(0.145, 0.026, 10, 22, Math.PI * 0.88);
      mouthGeo.rotateZ(Math.PI * 1.06);
      const mouth = new THREE.Mesh(mouthGeo, mouthMat);
      placeOnFace(mouth, 0, -0.26, 0.015);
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
  eyes: THREE.Group;
  expression: THREE.Group;
  hair: THREE.Group;
  accessory: THREE.Group;
  backGear: THREE.Group;
  aura: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  skinMat: THREE.MeshStandardMaterial;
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
  } = opts;

  const moveBoost = Math.min(1, Math.max(0, travelSpeed));

  // Blink (with slightly relaxed eyelids for 'chill')
  const openScale = expression === 'chill' ? 0.72 : 1;
  const eyeScaleY = blinkOpen ? openScale : 0.12;
  parts.eyes.children.forEach((eye) => {
    eye.scale.y = eyeScaleY;
  });

  // Gentle head breathing tilt (slightly more dynamic when traveling)
  parts.headGroup.rotation.z = Math.sin(t * (1.3 + moveBoost * 1.4)) * (0.035 + moveBoost * 0.025);
  parts.headGroup.rotation.x = Math.sin(t * (0.9 + moveBoost * 2.2)) * 0.025 + moveBoost * 0.06;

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

  // Jetpack flames flare dramatically during travel or cheer
  parts.backGear.children.forEach((child) => {
    if (child.name === 'jetFlame') {
      const base = celebrating ? 1.45 : 0.82 + moveBoost * 0.85;
      child.scale.y = base + Math.sin(t * 24 + child.position.x * 5) * 0.3;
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
  const toneMat = new THREE.MeshStandardMaterial({ color: cfg.tone, roughness: 0.35, metalness: 0.2 });
  const outfitMat = new THREE.MeshStandardMaterial({ color: cfg.outfitColor || DEFAULT_OUTFIT_COLOR, roughness: 0.52, metalness: 0.14 });
  const skinMat = new THREE.MeshStandardMaterial({ color: cfg.skin, roughness: 0.44, metalness: 0.04 });
  const ringMat = new THREE.MeshStandardMaterial({
    color: cfg.tone,
    emissive: cfg.tone,
    emissiveIntensity: 0.9,
    roughness: 0.15,
    metalness: 0.3,
  });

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

  /* ── Head ── */
  const headGroup = new THREE.Group();
  headGroup.position.y = HEAD_Y;
  root.add(headGroup);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 48), skinMat);
  skull.scale.set(HEAD.rx, HEAD.ry, HEAD.rz);
  headGroup.add(skull);

  const earGeo = new THREE.SphereGeometry(0.17, 16, 16);
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.48, 0.96, 0.78);
    ear.position.set(side * (HEAD.rx + 0.01), -0.02, 0);
    headGroup.add(ear);
  });

  /* ── Eyes ── */
  const eyes = new THREE.Group();
  headGroup.add(eyes);

  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.16 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: cfg.eyesColor || DEFAULT_EYE_COLOR, roughness: 0.08, metalness: 0.1 });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const whiteGeo = new THREE.SphereGeometry(0.155, 24, 24);
  const pupilGeo = new THREE.SphereGeometry(0.095, 20, 20);
  const shineGeo = new THREE.SphereGeometry(0.03, 12, 12);
  const shineSmallGeo = new THREE.SphereGeometry(0.015, 10, 10);

  [-0.34, 0.34].forEach((x) => {
    const eye = new THREE.Group();
    const white = new THREE.Mesh(whiteGeo, eyeWhiteMat);
    white.scale.z = 0.55;
    white.position.z = -0.015;
    const pupil = new THREE.Mesh(pupilGeo, eyeMat);
    pupil.scale.z = 0.5;
    pupil.position.z = 0.045;
    const shine = new THREE.Mesh(shineGeo, shineMat);
    shine.position.set(0.044, 0.048, 0.086);
    const shineSmall = new THREE.Mesh(shineSmallGeo, shineMat);
    shineSmall.position.set(-0.038, -0.036, 0.084);

    eye.add(white, pupil, shine, shineSmall);
    placeOnFace(eye, x, EYE_Y);
    eyes.add(eye);
  });

  /* ── Expression (brows, blush, nose, mouth) ── */
  const expression = new THREE.Group();
  headGroup.add(expression);
  buildExpression(expression, cfg.expression || 'happy', cfg.hairColor);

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
    eyes,
    expression,
    hair,
    accessory,
    backGear,
    aura,
    leftArm,
    rightArm,
    skinMat,
    toneMat,
    outfitMat,
    ringMat,
    eyeMat,
    floorGlowMat,
    glowHover,
  };
}
