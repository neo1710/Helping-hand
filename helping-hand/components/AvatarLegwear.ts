import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { cord } from './AvatarWardrobe';

type Mat = THREE.MeshStandardMaterial;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const tau = Math.PI * 2;

// Radii from hip to hem, sampled at eighths of the leg. The fifth value is the knee.
const cuts: Record<string, number[]> = {
  joggers: [0.222, 0.224, 0.211, 0.191, 0.161, 0.178, 0.168, 0.147, 0.116],
  jeans: [0.219, 0.219, 0.198, 0.181, 0.168, 0.177, 0.17, 0.162, 0.158],
  cargo: [0.224, 0.23, 0.223, 0.219, 0.184, 0.204, 0.199, 0.186, 0.128],
  baggy: [0.238, 0.247, 0.25, 0.248, 0.236, 0.243, 0.246, 0.25, 0.217],
  slacks: [0.223, 0.213, 0.195, 0.183, 0.178, 0.18, 0.184, 0.188, 0.198],
  greaves: [0.212, 0.208, 0.186, 0.175, 0.167, 0.155, 0.155, 0.152, 0.139],
  leggings: [0.207, 0.195, 0.168, 0.148, 0.13, 0.149, 0.131, 0.107, 0.094],
  flares: [0.217, 0.21, 0.182, 0.154, 0.143, 0.153, 0.177, 0.213, 0.272],
  cropped: [0.236, 0.238, 0.239, 0.241, 0.245, 0.246, 0.252, 0.25, 0.249],
  shorts: [0.225, 0.234, 0.237, 0.24, 0.24],
  bare: [0.184, 0.17, 0.154, 0.14, 0.124, 0.13, 0.118, 0.101, 0.096],
};

export function pleatedSkirt(parent: THREE.Group, fabric: Mat, accent: Mat) {
  const skirt = new THREE.Group();
  skirt.name = 'pleatedSkirt';
  skirt.position.y = 0.154;
  const cloth = fabric.clone();
  cloth.side = THREE.DoubleSide;
  for (const [top, bottom, mat] of [[0, 0.89, cloth], [0.89, 0.94, accent], [0.94, 1, cloth]] as const) {
    const geo = new THREE.CylinderGeometry(1, 1, 1, 144, 7, true);
    const p = geo.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const t = THREE.MathUtils.lerp(top, bottom, 0.5 - p.getY(i));
      const a = Math.atan2(p.getX(i), p.getZ(i));
      const r = 0.528 + 0.22 * t + (Math.sin(18 * a) + 0.4 * Math.sin(36 * a)) * 0.037 * t;
      p.setXYZ(i, r * Math.sin(a), -0.554 * t, r * 0.82 * Math.cos(a));
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    if (mat === cloth) mesh.userData.syncColor = 'pants';
    skirt.add(mesh);
  }
  parent.add(skirt);
}

// A single surface crosses the knee. Blend the shin transform through the bend
// zone so stripes, folds and the fabric stay connected at every stride angle.
function bindKnee(mesh: THREE.Mesh, knee: number) {
  const geo = mesh.geometry;
  const p = geo.getAttribute('position') as THREE.BufferAttribute;
  const n = geo.getAttribute('normal') as THREE.BufferAttribute;
  const rest = Float32Array.from(p.array);
  const normal = Float32Array.from(n.array);
  const weights = Float32Array.from({ length: p.count }, (_, i) =>
    THREE.MathUtils.smoothstep(-p.getY(i) - knee, -0.134, 0.134));
  p.setUsage(THREE.DynamicDrawUsage);
  n.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  let previous = 0;
  mesh.userData.bend = (angle: number) => {
    if (Math.abs(angle - previous) < 0.0001) return;
    previous = angle;
    const c = Math.cos(angle) - 1, s = Math.sin(angle);
    for (let i = 0; i < p.count; i++) {
      const w = weights[i];
      if (!w) continue;
      const j = i * 3 + 1, y = rest[j] + knee, z = rest[j + 1];
      p.setXYZ(i, rest[j - 1], y + w * (c * y - s * z) - knee, z + w * (s * y + c * z));
      const ny = normal[j], nz = normal[j + 1];
      n.setXYZ(i, normal[j - 1], ny + w * (c * ny - s * nz), nz + w * (s * ny + c * nz));
    }
    p.needsUpdate = n.needsUpdate = true;
  };
}

export function dressLeg(
  hip: THREE.Group, shin: THREE.Group, side: number, style: string, thigh: number, calf: number,
  fabric: Mat, skin: Mat, accent: Mat, glow: Mat, dark: Mat, metal: Mat, white: Mat, highShoe: boolean
) {
  const length = thigh + calf;
  const denim = style === 'jeans', pleated = style === 'pleated', short = style === 'shorts';
  const loose = ['baggy', 'cargo', 'joggers'].includes(style);
  const ankle = highShoe && !['baggy', 'flares'].includes(style) ? 0.84 : 0.977;
  const coverBoot = highShoe && style === 'flares';
  const hem = short ? 0.345 : style === 'cropped' ? 0.706 : ankle;
  const cut = cuts[style] || cuts.joggers;
  function radius(t: number, profile = cut) {
    const i = THREE.MathUtils.clamp(t * 8, 0, profile.length - 1);
    const r = THREE.MathUtils.lerp(profile[Math.floor(i)], profile[Math.ceil(i)], i % 1);
    return r + (coverBoot ? 0.035 * Math.exp(-((t - 0.813) ** 2) / 0.007) : 0);
  }
  function surface(profile: number[], end: number, material: Mat, bare: boolean) {
    const geo = new THREE.CylinderGeometry(1, 1, 1, 40, 40, true);
    const p = geo.getAttribute('position');
    const colors = [];
    for (let i = 0; i < p.count; i++) {
      const t = THREE.MathUtils.lerp(-0.042, end, 0.5 - p.getY(i));
      const a = Math.atan2(p.getX(i), p.getZ(i));
      const fold = Math.sin(t * 73 + side * Math.sin(a) * 3) *
        (Math.exp(-((t - 0.46) ** 2) / 0.007) + Math.exp(-((t - end + 0.094) ** 2) / 0.005));
      const crease = style === 'slacks' ? 0.022 * Math.abs(Math.cos(a)) ** 40 : 0;
      const r = radius(t, profile) + (bare ? 0 : crease + (loose ? 0.013 : 0.004) * fold);
      p.setXYZ(i, Math.sin(a) * r, -length * t, Math.cos(a) * r * 1.05);
      const wash = denim ? 0.65 * Math.max(0, Math.cos(a)) ** 5 * Math.sin(Math.PI * t) : 0;
      const light = 0.95 + wash + fold * 0.085 - Math.max(0, 0.2 - t) * 1.9;
      colors.push(light, light, light);
    }
    geo.computeVertexNormals();
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const mat = material.clone();
    mat.vertexColors = true;
    mat.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.syncColor = bare ? 'skin' : 'pants';
    bindKnee(mesh, thigh);
    hip.add(mesh);
  }
  if (short || pleated || style === 'cropped') surface(cuts.bare, 1, skin, true);
  if (pleated) return;
  surface(cut, hem, fabric, false);

  function cuff(t: number, width: number, mat: Mat, extra = 0.009) {
    const r = radius(t) + extra;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r, r, width, 40), mat);
    band.scale.z = 1.05;
    band.position.y = -(t * length) + (t > 0.5 ? thigh : 0);
    (t > 0.5 ? shin : hip).add(band);
  }
  function seam(a: number, from: number, to: number, mat: Mat, width: number, curve = 0) {
    const points = Array.from({ length: 18 }, (_, i) => {
      const t = THREE.MathUtils.lerp(from, to, i / 17);
      const angle = a + curve * Math.sin(t * tau);
      const r = radius(t) + 0.005;
      return v(side * Math.sin(angle) * r, -length * t, Math.cos(angle) * r * 1.05);
    });
    bindKnee(cord(hip, points, width, mat), thigh);
  }
  switch (style) {
    case 'jeans': {
      const thread = new THREE.MeshStandardMaterial({ color: 0xdca16a, roughness: 0.85 });
      seam(1.17, 0.028, hem - 0.086, thread, 0.005);
      seam(1.24, 0.028, hem - 0.086, thread, 0.004);
      cuff(hem - 0.049, 0.09, dark, 0.021);
      cuff(hem - 0.028, 0.011, thread, 0.024);
      for (const z of [-1, 1]) {
        const path = [[-0.1, 0.07], [-0.08, 0.222], [0, 0.26], [0.096, 0.22], [0.112, 0.06]];
        cord(hip, path.map(([x, t]) => v(side * x, -t * length, z * Math.sqrt(radius(t) ** 2 - x ** 2) * 1.05)), 0.006, thread);
      }
      break;
    }
    case 'greaves': {
      for (const [parent, y, size, depth] of [[hip, -0.211, 0.26, 0.18], [shin, 0, 0.176, 0.186], [shin, -0.23, 0.245, 0.166]] as const) {
        const plate = new THREE.Mesh(new RoundedBoxGeometry(0.265, size, 0.128, 3, 0.051), parent === shin && y === 0 ? dark : metal);
        plate.position.set(0, y, depth);
        parent.add(plate);
        const slot = new THREE.Mesh(new RoundedBoxGeometry(0.149, 0.028, 0.018, 2, 0.009), glow);
        slot.position.z = 0.064;
        plate.add(slot);
      }
      break;
    }
    case 'cargo': {
      const pocket = new THREE.Group();
      pocket.position.set(side * 0.148, -0.226, 0.158);
      pocket.rotation.y = side * 0.73;
      for (const [y, z, h, mat] of [[0, 0, 0.241, dark], [0.081, 0.029, 0.083, fabric], [0.048, 0.074, 0.052, metal]] as const) {
        const piece = new THREE.Mesh(new RoundedBoxGeometry(mat === metal ? 0.059 : 0.261, h, 0.104, 2, 0.022), mat);
        piece.position.set(0, y, z);
        pocket.add(piece);
      }
      hip.add(pocket);
      cuff(hem - 0.069, 0.084, dark, 0.021);
      cuff(hem - 0.058, 0.018, accent, 0.026);
      break;
    }
    case 'shorts':
      seam(1.05, 0.01, hem - 0.03, white, 0.019);
      cuff(hem - 0.026, 0.046, accent);
      break;
    case 'leggings':
      seam(0.79, 0.04, hem, glow, 0.012, 0.54);
      seam(1.12, 0.04, hem, accent, 0.017, 0.54);
      break;
    case 'slacks':
      seam(0, 0.05, hem - 0.01, fabric, 0.018);
      cuff(hem - 0.025, 0.035, fabric);
      break;
    case 'baggy':
      cuff(hem - 0.044, 0.081, fabric, 0.023);
      break;
    case 'flares':
      seam(0.89, 0.07, hem, accent, 0.009, 0.15);
      cuff(hem - 0.013, 0.024, accent);
      break;
    case 'cropped':
      cuff(hem - 0.056, 0.101, dark, 0.014);
      cuff(hem - 0.079, 0.014, white, 0.017);
      break;
    default:
      seam(1.01, 0.04, hem - 0.09, accent, 0.021);
      cuff(hem - 0.048, 0.104, dark, 0.018);
  }
}
