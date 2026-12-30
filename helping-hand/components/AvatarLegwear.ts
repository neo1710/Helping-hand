import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { cord } from './AvatarWardrobe';
import { getCachedFabricBump } from './AvatarAnatomy';

type Mat = THREE.MeshStandardMaterial;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const tau = Math.PI * 2;

// Sculpted anatomical radii from hip to hem (sampled at eighths; index 4 is knee).
const cuts: Record<string, number[]> = {
  joggers: [0.212, 0.216, 0.198, 0.176, 0.15, 0.168, 0.156, 0.132, 0.106],
  jeans: [0.212, 0.208, 0.188, 0.17, 0.158, 0.166, 0.16, 0.152, 0.147],
  skinny_jeans: [0.204, 0.194, 0.168, 0.146, 0.13, 0.144, 0.126, 0.104, 0.094],
  wide_jeans: [0.216, 0.233, 0.226, 0.221, 0.219, 0.229, 0.239, 0.252, 0.267],
  palazzo: [0.236, 0.248, 0.264, 0.278, 0.292, 0.308, 0.322, 0.336, 0.348],
  cargo: [0.218, 0.224, 0.216, 0.21, 0.178, 0.196, 0.19, 0.176, 0.122],
  baggy: [0.232, 0.24, 0.244, 0.242, 0.23, 0.238, 0.242, 0.246, 0.212],
  slacks: [0.216, 0.204, 0.186, 0.173, 0.166, 0.17, 0.173, 0.176, 0.184],
  greaves: [0.208, 0.202, 0.182, 0.17, 0.162, 0.152, 0.152, 0.148, 0.134],
  leggings: [0.202, 0.19, 0.163, 0.142, 0.124, 0.142, 0.124, 0.1, 0.088],
  flares: [0.21, 0.202, 0.176, 0.148, 0.138, 0.148, 0.174, 0.21, 0.268],
  cropped: [0.228, 0.232, 0.234, 0.236, 0.24, 0.242, 0.246, 0.246, 0.244],
  shorts: [0.218, 0.226, 0.23, 0.234, 0.234],
  // Sculpted bare leg: fuller thigh, gentle knee taper, defined gastrocnemius calf, slender ankle
  bare: [0.182, 0.17, 0.15, 0.13, 0.112, 0.126, 0.114, 0.094, 0.084],
};

export function buildSkirt(
  parent: THREE.Group,
  fabric: Mat,
  accent: Mat,
  variant: boolean | 'pleated' | 'tiered' | 'denim_skirt' | 'long_skirt' | 'evening' | 'sundress' | 'indian',
) {
  const mode = variant === true ? 'tiered' : variant === false ? 'pleated' : variant;
  const skirt = new THREE.Group();
  skirt.name = 'skirt';
  skirt.position.y = 0.154;
  const cloth = fabric.clone();
  cloth.side = THREE.DoubleSide;
  if (mode === 'denim_skirt') {
    cloth.bumpMap = getCachedFabricBump('denim');
    cloth.bumpScale = 0.022;
    cloth.roughness = 0.88;
  }

  const isLong = mode === 'long_skirt' || mode === 'evening' || mode === 'indian';
  const isSundress = mode === 'sundress';
  const isDenim = mode === 'denim_skirt';
  const tiered = mode === 'tiered' || mode === 'indian';

  const bands: [number, number, Mat][] = tiered
    ? [
        [0.36, 0.94, cloth],
        [0.94, 1, accent],
        [0, 0.48, cloth],
        [0.48, 0.54, accent],
      ]
    : isDenim
      ? [
          [0, 0.9, cloth],
          [0.9, 1, accent],
        ]
      : [
          [0, 0.9, cloth],
          [0.9, 0.95, accent],
          [0.95, 1, cloth],
        ];

  for (const [bandIdx, [top, bottom, mat]] of bands.entries()) {
    const geo = new THREE.CylinderGeometry(1, 1, 1, tiered ? 72 : 108, mat === accent ? 1 : 8, true);
    const p = geo.getAttribute('position');
    // Offset outer tiered/accent bands slightly outward to prevent z-fighting across skirt layers.
    const tierOut = tiered ? (bandIdx >= 2 ? 0.032 : 0.0) : mat === accent ? 0.008 : 0.0;
    for (let i = 0; i < p.count; i++) {
      const t = THREE.MathUtils.lerp(top, bottom, 0.5 - p.getY(i));
      const a = Math.atan2(p.getX(i), p.getZ(i));
      const r =
        tierOut +
        (isLong
          ? 0.49 +
            (mode === 'indian' ? 0.54 : 0.34) * t +
            (mode === 'indian' ? 0.045 * Math.cos(14 * a) * t : 0.024 * Math.sin(10 * a) * t)
          : isDenim
            ? 0.49 + 0.11 * t
            : isSundress
              ? 0.49 + 0.34 * t + 0.032 * Math.sin(14 * a) * t
              : tiered
                ? 0.51 + (bottom < 0.6 ? 0.39 : 0.25) * t + 0.032 * Math.cos(10 * a) * t
                : 0.5 + 0.21 * t + (Math.sin(18 * a) + 0.4 * Math.sin(36 * a)) * 0.034 * t);
      const drop =
        mode === 'evening' || mode === 'indian'
          ? 1.18
          : mode === 'long_skirt'
            ? 1.08
            : isSundress
              ? 0.78
              : tiered
                ? 0.62 + 0.024 * Math.cos(10 * a)
                : isDenim
                  ? 0.5
                  : 0.55;
      p.setXYZ(i, r * Math.sin(a), -drop * t, r * 0.82 * Math.cos(a));
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    if (mat === cloth) mesh.userData.syncColor = 'pants';
    skirt.add(mesh);
  }
  parent.add(skirt);
}

// Smooth skinning across the knee joint so fabric & bare legs deform cleanly at every angle.
function bindKnee(mesh: THREE.Mesh, knee: number) {
  const geo = mesh.geometry;
  const p = geo.getAttribute('position') as THREE.BufferAttribute;
  const n = geo.getAttribute('normal') as THREE.BufferAttribute;
  const rest = Float32Array.from(p.array);
  const normal = Float32Array.from(n.array);
  const weights = Float32Array.from({ length: p.count }, (_, i) =>
    THREE.MathUtils.smoothstep(-p.getY(i) - knee, -0.145, 0.145),
  );
  p.setUsage(THREE.DynamicDrawUsage);
  n.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  let previous = 0;
  mesh.userData.bend = (angle: number) => {
    if (Math.abs(angle - previous) < 0.0001) return;
    previous = angle;
    const c = Math.cos(angle) - 1;
    const s = Math.sin(angle);
    for (let i = 0; i < p.count; i++) {
      const w = weights[i];
      if (!w) continue;
      const j = i * 3 + 1;
      const y = rest[j] + knee;
      const z = rest[j + 1];
      p.setXYZ(i, rest[j - 1], y + w * (c * y - s * z) - knee, z + w * (s * y + c * z));
      const ny = normal[j];
      const nz = normal[j + 1];
      n.setXYZ(i, normal[j - 1], ny + w * (c * ny - s * nz), nz + w * (s * ny + c * nz));
    }
    p.needsUpdate = n.needsUpdate = true;
  };
}

export function dressLeg(
  hip: THREE.Group,
  shin: THREE.Group,
  side: number,
  style: string,
  thigh: number,
  calf: number,
  fabric: Mat,
  skin: Mat,
  accent: Mat,
  glow: Mat,
  dark: Mat,
  metal: Mat,
  white: Mat,
  shoeStyle: string,
  profile: { thighThickness: number; calfThickness: number; hipWidth: number },
) {
  const length = thigh + calf;
  const denim = style === 'jeans' || style === 'skinny_jeans' || style === 'wide_jeans';
  const skirt = ['pleated', 'tiered', 'denim_skirt', 'long_skirt', 'evening', 'sundress', 'indian'].includes(
    style,
  );
  const short = style === 'shorts';
  const loose = ['baggy', 'cargo', 'joggers', 'wide_jeans', 'palazzo'].includes(style);
  // End the trouser inside the collar, at a fixed distance from the
  // ankle. A percentage of leg length left tall characters above the boot.
  const boot = ['high', 'boots', 'ankle_boots', 'combat_boots', 'fantasy_boots'].includes(shoeStyle);
  const coverBoot = boot && ['baggy', 'flares', 'wide_jeans', 'palazzo'].includes(style);
  const bootInset =
    shoeStyle === 'ankle_boots'
      ? 0.093
      : shoeStyle === 'combat_boots' || shoeStyle === 'fantasy_boots'
        ? 0.163
        : 0.12;
  const ankle = boot && !coverBoot ? bootInset : loose || style === 'flares' ? -0.01 : 0.015;
  const hem = short ? 0.345 : style === 'cropped' ? 0.706 : 1 - ankle / length;
  const cut = cuts[style] || cuts.joggers;

  const { thighThickness, calfThickness, hipWidth } = profile;
  function radius(t: number, profile = cut) {
    const i = THREE.MathUtils.clamp(t * 8, 0, profile.length - 1);
    const j = Math.floor(i),
      u = i - j;
    const at = (k: number) => profile[THREE.MathUtils.clamp(k, 0, profile.length - 1)];
    // Interpolate the silhouette with continuous tangents at the knee and calf.
    const a = at(j),
      b = at(j + 1);
    const r =
      THREE.MathUtils.lerp(a, b, u * u * (3 - 2 * u)) +
      0.5 * u * (1 - u) * ((1 - u) * (b - at(j - 1)) - u * (at(j + 2) - a));
    const fullness = THREE.MathUtils.lerp(
      thighThickness * 0.6 + hipWidth * 0.4,
      calfThickness,
      THREE.MathUtils.smoothstep(t, 0.23, 0.68),
    );
    return r * 0.79 * fullness + (coverBoot ? 0.032 * Math.exp(-((t - 0.813) ** 2) / 0.007) : 0);
  }

  function surface(profile: number[], end: number, material: Mat, bare: boolean) {
    const geo = new THREE.CylinderGeometry(1, 1, 1, 26, 32, true);
    const p = geo.getAttribute('position');
    const colors = [];
    for (let i = 0; i < p.count; i++) {
      const t = THREE.MathUtils.lerp(bare && !skirt ? hem - 0.065 : -0.082, end, 0.5 - p.getY(i));
      const a = Math.atan2(p.getX(i), p.getZ(i));
      const fold =
        Math.sin(t * 68 + side * Math.sin(a) * 3) *
        (Math.exp(-((t - 0.46) ** 2) / 0.007) + Math.exp(-((t - end + 0.094) ** 2) / 0.005));
      const crease = style === 'slacks' ? 0.02 * Math.abs(Math.cos(a)) ** 40 : 0;
      // Subtle sculpted calf/knee shaping in Z on bare legs
      const calfBack = bare ? Math.exp(-((t - 0.65) ** 2) / 0.014) * Math.max(0, -Math.cos(a)) * 0.022 : 0;
      const kneeFront = bare ? Math.exp(-((t - 0.49) ** 2) / 0.004) * Math.max(0, Math.cos(a)) * 0.012 : 0;
      const r = radius(t, profile) + (bare ? calfBack + kneeFront : crease + (loose ? 0.013 : 0.004) * fold);
      const seat = 1 - THREE.MathUtils.smoothstep(t, -0.05, 0.19);
      const cuff = THREE.MathUtils.smoothstep(t, -0.085, -0.018);
      const squeeze = 1 - 0.035 * seat - 0.3 * (1 - cuff);
      p.setXYZ(
        i,
        Math.sin(a) * r * squeeze - side * 0.014 * seat,
        -length * t,
        Math.cos(a) * r * squeeze * (1.04 + 0.13 * seat),
      );
      const wash = denim ? 0.29 * Math.max(0, Math.cos(a)) ** 5 * Math.sin(Math.PI * t) : 0;
      const light = bare ? 1 : 0.96 + wash + fold * 0.075 - Math.max(0, 0.2 - t) * 1.4;
      colors.push(light, light, light);
    }
    geo.computeVertexNormals();
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const mat = material.clone();
    mat.vertexColors = true;
    mat.side = THREE.DoubleSide;
    if (!bare && denim) {
      mat.bumpMap = getCachedFabricBump('denim');
      mat.bumpScale = 0.02;
      mat.roughness = 0.88;
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.syncColor = bare ? 'skin' : 'pants';
    bindKnee(mesh, thigh);
    hip.add(mesh);
  }

  if (short || skirt || style === 'cropped' || ['flats', 'heels', 'sandals'].includes(shoeStyle))
    surface(cuts.bare, 1 + 0.087 / length, skin, true);
  if (skirt) return;
  surface(cut, hem, fabric, false);

  function cuff(t: number, width: number, mat: Mat, extra = 0.009) {
    const r = radius(t) + extra;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r, r, width, 36), mat);
    band.scale.z = 1.04;
    band.position.y = -(t * length) + (t > 0.5 ? thigh : 0);
    (t > 0.5 ? shin : hip).add(band);
  }

  function seam(a: number, from: number, to: number, mat: Mat, width: number, curve = 0) {
    const points = Array.from({ length: 45 }, (_, i) => {
      const t = THREE.MathUtils.lerp(from, to, i / 44);
      const angle = a + curve * Math.sin(t * tau);
      const fold =
        Math.sin(t * 68 + Math.sin(angle) * 3) *
        (Math.exp(-((t - 0.46) ** 2) / 0.007) + Math.exp(-((t - hem + 0.094) ** 2) / 0.005));
      const r = radius(t) + 0.002 + (loose ? 0.013 : 0.004) * fold;
      return v(side * Math.sin(angle) * r, -length * t, Math.cos(angle) * r * 1.04);
    });
    bindKnee(cord(hip, points, width, mat), thigh);
  }

  switch (style) {
    case 'jeans':
    case 'skinny_jeans':
    case 'wide_jeans': {
      const thread = new THREE.MeshStandardMaterial({ color: 0xdca16a, roughness: 0.85 });
      seam(1.17, 0.048, hem - 0.042, thread, 0.003);
      seam(1.24, 0.048, hem - 0.042, thread, 0.003);
      cuff(hem - 0.031, 0.062, fabric, 0.008);
      cuff(hem - 0.026, 0.006, thread, 0.011);
      for (const z of [-1]) {
        const path = [
          [-0.084, 0.068],
          [-0.069, 0.164],
          [0, 0.182],
          [0.071, 0.165],
          [0.082, 0.066],
        ];
        cord(
          hip,
          path.map(([x, t]) =>
            v(side * x, -t * length, z * Math.sqrt(Math.max(0.01, radius(t) ** 2 - x ** 2)) * 1.04),
          ),
          0.006,
          thread,
        );
      }
      break;
    }
    case 'palazzo': {
      cuff(hem - 0.022, 0.036, accent, 0.01);
      seam(0.95, 0.04, hem - 0.01, accent, 0.012);
      break;
    }
    case 'greaves': {
      for (const [parent, y, size, depth] of [
        [hip, -0.24, 0.27, 0.175],
        [shin, 0, 0.18, 0.182],
        [shin, -0.27, 0.255, 0.162],
      ] as const) {
        const plate = new THREE.Mesh(
          new RoundedBoxGeometry(0.255, size, 0.125, 3, 0.048),
          parent === shin && y === 0 ? dark : metal,
        );
        plate.position.set(0, (y * thigh) / 0.56, depth * 0.78);
        parent.add(plate);
        const slot = new THREE.Mesh(new RoundedBoxGeometry(0.145, 0.026, 0.018, 2, 0.009), glow);
        slot.position.z = 0.062;
        plate.add(slot);
      }
      break;
    }
    case 'cargo': {
      const pocket = new THREE.Group();
      pocket.position.set(side * 0.114, -thigh * 0.43, 0.123);
      pocket.rotation.y = side * 0.72;
      for (const [y, z, h, mat] of [
        [0, 0, 0.24, dark],
        [0.08, 0.028, 0.082, fabric],
        [0.048, 0.072, 0.05, metal],
      ] as const) {
        const piece = new THREE.Mesh(
          new RoundedBoxGeometry(mat === metal ? 0.058 : 0.255, h, 0.1, 2, 0.022),
          mat,
        );
        piece.position.set(0, y, z);
        pocket.add(piece);
      }
      hip.add(pocket);
      cuff(hem - 0.068, 0.082, dark, 0.019);
      cuff(hem - 0.056, 0.018, accent, 0.024);
      break;
    }
    case 'shorts':
      seam(1.05, 0.01, hem - 0.03, white, 0.018);
      cuff(hem - 0.026, 0.044, accent);
      break;
    case 'leggings':
      seam(0.79, 0.04, hem, glow, 0.011, 0.52);
      seam(1.12, 0.04, hem, accent, 0.016, 0.52);
      break;
    case 'slacks':
      seam(0, 0.05, hem - 0.01, fabric, 0.017);
      cuff(hem - 0.025, 0.034, fabric);
      break;
    case 'baggy':
      cuff(hem - 0.044, 0.08, fabric, 0.022);
      break;
    case 'flares':
      seam(0.89, 0.07, hem, accent, 0.009, 0.15);
      cuff(hem - 0.013, 0.024, accent);
      break;
    case 'cropped':
      cuff(hem - 0.055, 0.098, dark, 0.014);
      cuff(hem - 0.078, 0.014, white, 0.017);
      break;
    default:
      seam(1.01, 0.003, hem - 0.085, accent, 0.013);
      cuff(hem - 0.046, 0.1, dark, 0.017);
  }
}
