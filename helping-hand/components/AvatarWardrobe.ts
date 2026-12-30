import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { getCachedFabricBump } from './AvatarAnatomy';

type Point = [number, number];
type Material = THREE.Material;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function cord(parent: THREE.Object3D, path: THREE.Vector3[], radius: number, mat: Material) {
  const curve = new THREE.CatmullRomCurve3(path);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, radius, 8), mat);
  parent.add(tube);
  return tube;
}

/** Return realistic physical material properties per garment type (cotton/denim/leather/knit/silk/metal). */
export function applyGarmentMaterial(
  mat: THREE.MeshStandardMaterial,
  clothingStyle: string,
): THREE.MeshStandardMaterial {
  const style = clothingStyle || 'hoodie';
  if (['denim', 'crop_jacket', 'dungarees'].includes(style)) {
    mat.roughness = 0.88;
    mat.metalness = 0.02;
    mat.bumpMap = getCachedFabricBump('denim');
    mat.bumpScale = 0.022;
  } else if (['leather_jacket', 'biker'].includes(style)) {
    mat.roughness = 0.34;
    mat.metalness = 0.14;
    mat.bumpMap = getCachedFabricBump('leather');
    mat.bumpScale = 0.014;
  } else if (['sweater', 'turtleneck', 'cardigan', 'hoodie'].includes(style)) {
    mat.roughness = 0.9;
    mat.metalness = 0.01;
    mat.bumpMap = getCachedFabricBump('knit');
    mat.bumpScale = 0.024;
  } else if (['armor', 'cyber_heroine', 'fantasy_warrior'].includes(style)) {
    mat.roughness = 0.32;
    mat.metalness = 0.62;
    mat.bumpMap = null;
  } else if (
    [
      'blouse',
      'floral_blouse',
      'puff_blouse',
      'kurti',
      'kimono',
      'robe',
      'evening_dress',
      'indian_traditional',
      'floral_sundress',
    ].includes(style)
  ) {
    mat.roughness = 0.62;
    mat.metalness = 0.03;
    mat.bumpMap = null;
  } else {
    mat.roughness = 0.82;
    mat.metalness = 0.01;
    mat.bumpMap = getCachedFabricBump('cotton');
    mat.bumpScale = 0.012;
  }
  mat.needsUpdate = true;
  return mat;
}

// Smooth oval cross sections shared by torso garments and their stitched panels.
function radius(y: number) {
  return (
    0.52 +
    y * 0.088 +
    0.014 * Math.sin(3.4 * y) +
    0.008 * Math.sin(36 * y) * Math.exp(-((y - 0.16) ** 2) / 0.018)
  );
}
function front(x: number, y: number, lift: number) {
  return v(x, y, Math.sqrt(Math.max(0, radius(y) ** 2 - x * x)) * 0.74 + lift);
}

export function garment(group: THREE.Group, fabric: Material, start = 0) {
  const profile = [new THREE.Vector2(0, start)];
  for (let i = 0; i <= 44; i++) {
    const y = start + ((0.85 - start) * i) / 44;
    profile.push(new THREE.Vector2(radius(y), y));
  }
  profile.push(
    new THREE.Vector2(0.555, 0.89),
    new THREE.Vector2(0.51, 0.945),
    new THREE.Vector2(0.415, 0.995),
    new THREE.Vector2(0.285, 1.032),
    new THREE.Vector2(0, 1.045),
  );
  const geo = new THREE.LatheGeometry(profile, 64);
  geo.scale(1, 1, 0.74);
  const attr = geo.getAttribute('position');
  const colors = [];
  for (let i = 0; i < attr.count; i++) {
    const y = attr.getY(i);
    const light = 0.98 - 0.34 * y ** 4 - 0.14 * Math.exp(-((y - 0.12) ** 2) / 0.002);
    colors.push(light, light, light);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const shirt = new THREE.Mesh(geo, fabric);
  shirt.userData.syncColor = 'outfit';
  group.add(shirt);
}

// Split each quadrant at neckline and armhole so skin, binding and fabric share vertices cleanly.
export function sleevelessTop(
  group: THREE.Group,
  halter: boolean,
  fabric: Material,
  trim: Material,
  skin: Material,
) {
  const rows = 40;
  const quarter = 20;
  const cols = quarter * 4;
  const geo = new THREE.BufferGeometry();
  const points: number[] = [];
  const indices: number[][] = [[], [], []];
  for (let row = 0; row <= rows; row++) {
    const y = (row * 1.04) / rows;
    const shoulder = THREE.MathUtils.smoothstep(y, 0.79, 1.07);
    const r = radius(y) - shoulder ** 2 * 0.425;
    for (let col = 0; col < cols; col++) {
      const q = Math.floor(col / quarter);
      const back = q === 1 || q === 2;
      const k = q % 2 ? quarter - (col % quarter) : col % quarter;
      const neck = halter ? 0.975 : back ? 0.78 : 0.65;
      const scoop = Math.max(0, (y - neck) / (1.04 - neck));
      const arm = THREE.MathUtils.smoothstep(y, 0.52, 1.04);
      const inner = Math.sqrt(scoop) * (halter ? 0.23 : 0.76);
      const outer = Math.PI / 2 - Math.sqrt(arm) * (halter ? 1.18 : 0.47);
      const seam = halter ? 0.077 : 0.066;
      const angle =
        k <= 4
          ? (inner * k) / 4
          : k === 5
            ? inner + seam
            : k < 15
              ? THREE.MathUtils.lerp(inner + seam, outer - seam, (k - 5) / 9)
              : THREE.MathUtils.lerp(outer, Math.PI / 2, (k - 15) / 5);
      const a = (q * Math.PI) / 2 + (q % 2 ? Math.PI / 2 - angle : angle);
      points.push(r * Math.sin(a), y, r * 0.74 * Math.cos(a));
      if (row === rows) continue;
      const cell = q % 2 ? k - 1 : k;
      const binding = (cell === 4 && inner > 0) || (cell === 14 && arm > 0);
      const mat = cell < 4 || cell >= 15 ? 2 : binding ? 1 : 0;
      const i = row * cols + col;
      const j = row * cols + ((col + 1) % cols);
      indices[mat].push(i, j, i + cols, j, j + cols, i + cols);
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setIndex(indices.flat());
  let start = 0;
  indices.forEach((list, mat) => {
    geo.addGroup(start, list.length, mat);
    start += list.length;
  });
  geo.computeVertexNormals();
  group.add(new THREE.Mesh(geo, [fabric, trim, skin]));
  if (halter) {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.258, 0.036, 8, 36), trim);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.028;
    group.add(collar);
  }
}

export function tailor(
  group: THREE.Group,
  style: string,
  fabric: Material,
  trim: Material,
  ink: Material,
  ivory: Material,
  metal: Material,
) {
  function panel(rows: [number, number, number][], mat: Material, lift = 0.016) {
    const geo = new THREE.PlaneGeometry(1, 1, 32, rows.length - 1);
    const attr = geo.getAttribute('position');
    for (let i = 0; i < attr.count; i++) {
      const [y, x1, x2] = rows[rows.length - 1 - Math.floor(i / 33)];
      const p = front(THREE.MathUtils.lerp(x1, x2, (i % 33) / 32), y, lift);
      attr.setXYZ(i, p.x, p.y, p.z);
    }
    geo.computeVertexNormals();
    group.add(new THREE.Mesh(geo, mat));
  }
  function seam(points: Point[], mat: Material, width = 0.011, lift = 0.033) {
    return cord(
      group,
      points.map(([x, y]) => front(x, y, lift)),
      width,
      mat,
    );
  }
  function snap(x: number, y: number, mat: Material, r = 0.026) {
    const stud = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat);
    stud.scale.z = 0.65;
    stud.position.copy(front(x, y, 0.042));
    group.add(stud);
  }

  const sides = [-1, 1];

  if (style === 'saree') {
    const folds: [number, number, number][] = [
      [0.02, -0.52, -0.14],
      [0.17, -0.5, 0.01],
      [0.39, -0.31, 0.24],
      [0.62, -0.04, 0.41],
      [0.84, 0.11, 0.48],
      [0.959, 0.18, 0.42],
    ];
    panel(folds, fabric, 0.036);
    for (const fraction of [0, 0.09, 0.92, 1])
      seam(
        folds.map(([y, x, z]) => [THREE.MathUtils.lerp(x, z, fraction), y]),
        trim,
        0.015,
        0.061,
      );
    snap(0.295, 0.795, metal, 0.052);
    return;
  }
  if (style === 'blazer') {
    panel(
      [
        [0.32, 0, 0],
        [0.94, -0.25, 0.25],
      ],
      ivory,
    );
    for (const side of sides) {
      const lapel: [number, number, number][] = [
        [0.3, 0, 0],
        [0.71, 0.11, 0.32],
        [0.77, 0.15, 0.26],
        [0.79, 0.16, 0.35],
        [0.95, 0.21, 0.24],
      ];
      panel(
        lapel.map(([y, l, r]) => (side > 0 ? [y, l, r] : [y, -r, -l])),
        ink,
        0.042,
      );
      seam(
        [
          [side * 0.19, 0.21],
          [side * 0.41, 0.25],
        ],
        ink,
        0.019,
      );
    }
    for (const y of [0.16, 0.29]) snap(0, y, metal);
    return;
  }
  if (style === 'graphic_tee') {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.365, 0.046, 10, 40), trim);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.93;
    group.add(collar);
    panel(
      [
        [0.42, -0.22, 0.22],
        [0.76, -0.22, 0.22],
      ],
      ivory,
      0.022,
    );
    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.115), trim);
    emblem.scale.set(1.0, 1.0, 0.28);
    emblem.position.copy(front(0, 0.59, 0.038));
    group.add(emblem);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.016, 8, 28), ink);
    halo.position.copy(front(0, 0.59, 0.036));
    group.add(halo);
    return;
  }

  if (style === 'cardigan') {
    panel(
      [
        [0.06, -0.115, 0.115],
        [0.55, -0.115, 0.115],
        [0.91, -0.21, 0.21],
      ],
      ivory,
      0.016,
    );
    for (const s of sides) {
      seam(
        [
          [s * 0.12, 0.06],
          [s * 0.12, 0.55],
          [s * 0.215, 0.91],
        ],
        trim,
        0.028,
        0.026,
      );
      panel(
        [
          [0.12, s * 0.26 - 0.09, s * 0.26 + 0.09],
          [0.3, s * 0.26 - 0.09, s * 0.26 + 0.09],
        ],
        fabric,
        0.028,
      );
      seam(
        [
          [s * 0.17, 0.3],
          [s * 0.35, 0.3],
        ],
        trim,
        0.013,
        0.038,
      );
    }
    for (const y of [0.16, 0.3, 0.44, 0.58]) snap(0.115, y, metal, 0.026);
    return;
  }

  if (style === 'floral_blouse') {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.04, 10, 36), ivory);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.94;
    group.add(collar);
    const buds: Point[] = [
      [-0.28, 0.68],
      [0.24, 0.72],
      [-0.14, 0.45],
      [0.31, 0.4],
      [0.04, 0.26],
      [-0.3, 0.22],
      [0.18, 0.16],
    ];
    for (const [bx, by] of buds) {
      const bud = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), trim);
      bud.scale.z = 0.45;
      bud.position.copy(front(bx, by, 0.022));
      group.add(bud);
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), ivory);
      center.position.copy(front(bx, by, 0.036));
      group.add(center);
    }
    for (const y of [0.24, 0.42, 0.6, 0.78]) snap(0, y, ivory, 0.022);
    return;
  }

  if (style === 'puff_blouse') {
    for (const s of sides) {
      const ruffle = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 12), ivory);
      ruffle.scale.set(1.15, 0.48, 0.42);
      ruffle.position.copy(front(s * 0.16, 0.87, 0.022));
      ruffle.rotation.z = s * 0.24;
      group.add(ruffle);
    }
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 8, 18), trim);
    ribbon.position.copy(front(0, 0.79, 0.038));
    group.add(ribbon);
    for (const s of sides)
      seam(
        [
          [0, 0.78],
          [s * 0.06, 0.65],
          [s * 0.09, 0.56],
        ],
        trim,
        0.018,
        0.038,
      );
    for (const y of [0.14, 0.2, 0.26])
      seam(
        [
          [-0.44, y],
          [0, y],
          [0.44, y],
        ],
        ivory,
        0.008,
        0.018,
      );
    return;
  }

  if (style === 'crop_jacket') {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.062, 12, 40), ink);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.935;
    group.add(collar);
    panel(
      [
        [0.04, -0.45, 0.45],
        [0.26, -0.46, 0.46],
      ],
      ivory,
      0.01,
    );
    for (const s of sides) {
      seam(
        [
          [s * 0.14, 0.26],
          [s * 0.14, 0.9],
        ],
        metal,
        0.018,
        0.036,
      );
      panel(
        [
          [0.5, s * 0.28 - 0.1, s * 0.28 + 0.1],
          [0.64, s * 0.28 - 0.1, s * 0.28 + 0.1],
        ],
        fabric,
        0.025,
      );
      snap(s * 0.28, 0.58, metal, 0.024);
    }
    return;
  }

  if (style === 'leather_jacket') {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.072, 12, 40), ink);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.94;
    group.add(collar);
    seam(
      [
        [-0.08, 0.09],
        [0.16, 0.88],
      ],
      metal,
      0.018,
      0.042,
    );
    for (const s of sides) {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.055), ink);
      lapel.position.copy(front(s * 0.21, 0.72, 0.026));
      lapel.rotation.z = s * 0.34;
      group.add(lapel);
      snap(s * 0.24, 0.8, metal, 0.022);
      seam(
        [
          [s * 0.24, 0.24],
          [s * 0.4, 0.36],
        ],
        metal,
        0.015,
        0.038,
      );
    }
    const waistBelt = new THREE.Mesh(new THREE.TorusGeometry(0.515, 0.04, 10, 40), ink);
    waistBelt.scale.set(1.06, 0.76, 1);
    waistBelt.rotation.x = Math.PI / 2;
    waistBelt.position.y = 0.12;
    group.add(waistBelt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.04), metal);
    buckle.position.copy(front(0, 0.12, 0.042));
    group.add(buckle);
    return;
  }

  if (style === 'turtleneck') {
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.26, 32), fabric);
    neck.position.y = 1.02;
    group.add(neck);
    for (const y of [0.95, 1.03, 1.11]) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.022, 8, 32), fabric);
      rib.rotation.x = Math.PI / 2;
      rib.position.y = y;
      group.add(rib);
    }
    for (let x = -0.36; x <= 0.36; x += 0.18) {
      seam(
        [
          [x, 0.1],
          [x, 0.82],
        ],
        trim,
        0.008,
        0.012,
      );
    }
    return;
  }

  if (style === 'formal_shirt') {
    for (const s of sides) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.055), ivory);
      col.position.copy(front(s * 0.14, 0.9, 0.032));
      col.rotation.z = s * 0.28;
      group.add(col);
    }
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.62, 0.035), trim);
    tie.position.copy(front(0, 0.56, 0.038));
    group.add(tie);
    const knot = new THREE.Mesh(new THREE.OctahedronGeometry(0.062), trim);
    knot.scale.set(1.0, 0.9, 0.6);
    knot.position.copy(front(0, 0.84, 0.048));
    group.add(knot);
    panel(
      [
        [0.5, 0.18, 0.36],
        [0.64, 0.18, 0.36],
      ],
      ivory,
      0.02,
    );
    seam(
      [
        [0.18, 0.64],
        [0.36, 0.64],
      ],
      trim,
      0.014,
      0.03,
    );
    for (const y of [0.16, 0.3, 0.44, 0.58]) snap(0, y, ivory, 0.018);
    return;
  }

  if (style === 'kurti' || style === 'indian_traditional') {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 10, 36), trim);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.935;
    group.add(collar);
    panel(
      [
        [0.48, -0.1, 0.1],
        [0.91, -0.11, 0.11],
      ],
      trim,
      0.022,
    );
    seam(
      [
        [-0.1, 0.48],
        [0.1, 0.48],
      ],
      ivory,
      0.012,
      0.034,
    );
    for (const y of [0.56, 0.66, 0.76, 0.86]) snap(0, y, ivory, 0.02);
    if (style === 'kurti') {
      const flare = new THREE.Mesh(
        new THREE.CylinderGeometry(0.51, 0.64, 0.54, 36, 1, true),
        new THREE.MeshStandardMaterial({
          color: (fabric as THREE.MeshStandardMaterial).color?.clone?.() || 0xffffff,
          roughness: 0.65,
          side: THREE.DoubleSide,
        }),
      );
      flare.userData.syncColor = 'outfit';
      flare.scale.set(1.06, 1, 0.78);
      flare.position.y = -0.22;
      group.add(flare);
      const border = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.028, 8, 40), trim);
      border.scale.set(1.06, 0.78, 1);
      border.rotation.x = Math.PI / 2;
      border.position.y = -0.47;
      group.add(border);
    } else {
      // Flowing sheer dupatta scarf draped diagonally across chest
      const dupattaMat = new THREE.MeshStandardMaterial({
        color: (trim as THREE.MeshStandardMaterial).color?.clone?.() || 0xfbbf24,
        roughness: 0.5,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
      });
      cord(
        group,
        [front(-0.34, 0.9, 0.06), front(-0.08, 0.48, 0.09), front(0.32, 0.14, 0.08)],
        0.072,
        dupattaMat,
      );
      const belt = new THREE.Mesh(new THREE.TorusGeometry(0.525, 0.032, 10, 40), trim);
      belt.scale.set(1.06, 0.76, 1);
      belt.rotation.x = Math.PI / 2;
      belt.position.y = 0.1;
      group.add(belt);
    }
    return;
  }

  if (style === 'dungarees') {
    // Classic bib overalls over crisp ivory tee
    panel(
      [
        [0.04, -0.44, 0.44],
        [0.91, -0.44, 0.44],
      ],
      ivory,
      0.008,
    );
    panel(
      [
        [0.18, -0.26, 0.26],
        [0.68, -0.24, 0.24],
      ],
      fabric,
      0.03,
    );
    for (const s of sides) {
      seam(
        [
          [s * 0.2, 0.66],
          [s * 0.24, 0.96],
        ],
        fabric,
        0.056,
        0.034,
      );
      snap(s * 0.2, 0.65, metal, 0.032);
    }
    panel(
      [
        [0.36, -0.14, 0.14],
        [0.54, -0.14, 0.14],
      ],
      trim,
      0.042,
    );
    return;
  }

  if (style === 'hoodie') {
    panel(
      [
        [0.115, -0.34, 0.34],
        [0.19, -0.35, 0.35],
        [0.31, -0.232, 0.232],
        [0.4, -0.205, 0.205],
      ],
      fabric,
      0.026,
    );
    seam(
      [
        [-0.205, 0.398],
        [0, 0.398],
        [0.205, 0.398],
      ],
      fabric,
      0.013,
    );
    seam(
      [
        [-0.34, 0.12],
        [0, 0.12],
        [0.34, 0.12],
      ],
      fabric,
      0.014,
    );
    for (const s of sides) {
      seam(
        [
          [s * 0.34, 0.19],
          [s * 0.245, 0.294],
          [s * 0.205, 0.392],
        ],
        ink,
        0.022,
      );
      seam(
        [
          [s * 0.35, 0.2],
          [s * 0.257, 0.303],
          [s * 0.214, 0.4],
        ],
        trim,
        0.011,
        0.049,
      );
      seam(
        [
          [s * 0.32, 0.886],
          [s * 0.45, 0.704],
          [s * 0.548, 0.6],
        ],
        fabric,
        0.014,
        0.006,
      );
      const tie = new THREE.Group();
      tie.name = 'drawstring';
      tie.position.set(s * 0.16, 0.851, 0.53);
      group.add(tie);
      const eyelet = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.011, 8, 20), metal);
      tie.add(eyelet);
      const length = 0.34 + s * 0.034;
      const end = v(s * 0.029, -length, -0.038);
      cord(tie, [v(0, 0, 0), v(s * 0.012, -0.095, 0.018), v(s * 0.009, -0.23, -0.017), end], 0.016, trim);
      const aglet = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.021, 0.078, 12), metal);
      aglet.position.copy(end);
      tie.add(aglet);
    }
    return;
  }

  if (style === 'blouse') {
    for (const s of sides) {
      const collar = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), ivory);
      collar.scale.set(0.204, 0.115, 0.075);
      collar.position.copy(front(0.177 * s, 0.88, 0.018));
      collar.rotation.set(-0.25, s * 0.29, s * 0.26);
      group.add(collar);
      const loop = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), trim);
      loop.scale.set(0.116, 0.063, 0.038);
      loop.position.copy(front(0.108 * s, 0.766, 0.088));
      loop.rotation.z = s * 0.26;
      group.add(loop);
      seam(
        [
          [0, 0.748],
          [s * 0.045, 0.66],
          [s * 0.103, 0.55],
        ],
        trim,
        0.026,
        0.055,
      );
    }
    snap(0, 0.74, trim, 0.065);
    for (const y of [0.18, 0.34, 0.5]) snap(0, y, ivory);
    return;
  }

  if (style === 'wrap') {
    panel(
      [
        [0.6, 0, 0],
        [0.8, -0.223, 0.223],
        [0.967, -0.308, 0.308],
      ],
      ivory,
    );
    seam(
      [
        [0.31, 0.96],
        [0.226, 0.81],
        [0, 0.61],
      ],
      trim,
      0.04,
    );
    seam(
      [
        [-0.31, 0.96],
        [-0.226, 0.81],
        [0, 0.61],
        [0.274, 0.416],
        [0.39, 0.255],
      ],
      trim,
      0.043,
    );
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.562, 0.568, 0.115, 48), trim);
    belt.scale.z = 0.744;
    belt.position.y = 0.245;
    group.add(belt);
    snap(0.39, 0.253, ivory, 0.07);
    for (const s of sides)
      seam(
        [
          [0.39, 0.25],
          [0.39 + s * 0.049, 0.166],
          [0.36 + s * 0.109, 0.075],
        ],
        trim,
        0.031,
        0.08,
      );
    return;
  }

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.382, 0.065, 12, 48),
    style === 'denim' ? fabric : trim,
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.932;
  group.add(collar);

  if (style === 'sailor') {
    panel(
      [
        [0.42, 0, 0],
        [0.88, -0.45, 0.45],
      ],
      ivory,
    );
    for (const s of sides) {
      seam(
        [
          [0, 0.42],
          [s * 0.25, 0.64],
          [s * 0.46, 0.89],
        ],
        trim,
        0.042,
      );
      seam(
        [
          [0, 0.35],
          [s * 0.26, 0.58],
          [s * 0.51, 0.87],
        ],
        ivory,
      );
      const bow = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), trim);
      bow.scale.set(0.153, 0.082, 0.06);
      bow.rotation.z = s * 0.28;
      bow.position.set(s * 0.135, 0.46, 0.475);
      group.add(bow);
      seam(
        [
          [0, 0.43],
          [s * 0.056, 0.29],
          [s * 0.128, 0.18],
        ],
        trim,
        0.036,
        0.06,
      );
    }
    snap(0, 0.435, metal, 0.065);
    return;
  }

  if (style === 'jacket') {
    panel(
      [
        [0.06, -0.14, 0.14],
        [0.55, -0.145, 0.145],
        [0.9, -0.225, 0.225],
      ],
      ivory,
    );
    for (const s of sides) {
      seam(
        [
          [s * 0.145, 0.06],
          [s * 0.145, 0.55],
          [s * 0.225, 0.9],
        ],
        trim,
        0.036,
      );
      seam(
        [
          [s * 0.293, 0.16],
          [s * 0.435, 0.354],
        ],
        trim,
        0.022,
      );
      for (let i = 0; i < 4; i++) snap(s * 0.205, 0.145 + i * 0.15, metal, 0.021);
    }
    const badge = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.023, 8, 24), trim);
    badge.rotation.y = 0.49;
    badge.position.copy(front(0.324, 0.68, 0.033));
    group.add(badge);
    return;
  }

  if (style === 'denim') {
    for (const s of sides) {
      const x = s * 0.278;
      panel(
        [
          [0.375, x, x],
          [0.43, x - 0.13, x + 0.13],
          [0.65, x - 0.13, x + 0.13],
        ],
        fabric,
        0.024,
      );
      panel(
        [
          [0.544, x, x],
          [0.59, x - 0.14, x + 0.14],
          [0.67, x - 0.14, x + 0.14],
        ],
        trim,
        0.042,
      );
      seam(
        [
          [x - 0.125, 0.61],
          [x - 0.125, 0.435],
          [x, 0.39],
          [x + 0.125, 0.435],
          [x + 0.125, 0.61],
        ],
        ivory,
        0.007,
      );
      snap(x, 0.59, metal, 0.031);
      seam(
        [
          [s * 0.05, 0.08],
          [s * 0.05, 0.46],
          [s * 0.05, 0.87],
        ],
        ivory,
        0.007,
      );
      seam(
        [
          [s * 0.1, 0.71],
          [s * 0.22, 0.76],
          [s * 0.52, 0.79],
        ],
        trim,
        0.018,
      );
    }
    for (let i = 0; i < 5; i++) snap(0, 0.16 + i * 0.15, metal);
  } else {
    for (const s of sides) {
      seam(
        [
          [0, 0.47],
          [s * 0.28, 0.59],
          [s * 0.535, 0.745],
        ],
        trim,
        0.072,
      );
      seam(
        [
          [0, 0.58],
          [s * 0.28, 0.7],
          [s * 0.51, 0.85],
        ],
        ivory,
        0.021,
      );
      seam(
        [
          [s * 0.22, 0.165],
          [s * 0.41, 0.36],
        ],
        ink,
        0.026,
      );
      snap(s * 0.41, 0.36, metal);
    }
    seam(
      [
        [0, 0.07],
        [0, 0.45],
        [0, 0.89],
      ],
      ink,
      0.035,
      0.082,
    );
    seam(
      [
        [0, 0.07],
        [0, 0.45],
        [0, 0.89],
      ],
      metal,
      0.01,
      0.116,
    );
    const zip = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.011, 8, 20), metal);
    zip.position.set(0, 0.78, 0.56);
    group.add(zip);
  }
}

export function footwear(
  foot: THREE.Group,
  style: string,
  upper: Material,
  sole: Material,
  trim: Material,
  white: Material,
  dark: Material,
  drop: number,
  skin: Material,
) {
  const isAnkle = style === 'ankle_boots';
  const isCombat = style === 'combat_boots';
  const isFantasy = style === 'fantasy_boots';
  const boots = style === 'boots' || isAnkle || isCombat || isFantasy;
  const high = style === 'high';
  const sport = style === 'runner';
  const flats = style === 'flats';
  const platforms = style === 'platforms';
  const formal = style === 'formal';
  const leather = new THREE.MeshStandardMaterial({
    color: isCombat ? 0x18181b : isFantasy ? 0x451a03 : formal ? 0x111827 : 0x713e22,
    roughness: formal ? 0.24 : isCombat ? 0.36 : 0.62,
    metalness: formal ? 0.22 : 0.08,
  });
  const material = boots || formal ? leather : high ? trim : platforms ? dark : sport ? dark : upper;

  function block(w: number, h: number, d: number, y: number, z: number, mat: Material, r: number) {
    const geo = new RoundedBoxGeometry(w, h, d, 3, r);
    if (d > 0.36 || z > 0.2) {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        const toe = THREE.MathUtils.smoothstep(z, d * 0.08, d * 0.5);
        const heel = THREE.MathUtils.smoothstep(-z, 0.06, d * 0.5);
        const raise = toe ** 3 * 0.014;
        const curve = ((2 * x) / w) ** 2;
        const arch = h > 0.075 ? 0.036 * curve * (0.5 + y / h) : 0;
        p.setXYZ(
          i,
          x * (1 - 0.22 * toe ** 3 - 0.13 * heel),
          y + raise - arch - (h > 0.1 ? 0.03 * toe * (0.5 + y / h) : 0),
          z - Math.min(0.063, d * 0.23) * toe * curve,
        );
      }
      geo.computeVertexNormals();
    }
    const part = new THREE.Mesh(geo, mat);
    part.position.set(0, y, z);
    foot.add(part);
    return part;
  }

  if (style === 'sandals') {
    block(0.289, 0.032, 0.494, -drop + 0.016, 0.08, leather, 0.014);
    block(0.25, 0.138, 0.452, -drop + 0.097, 0.08, skin, 0.063);
    for (const z of [0.064, 0.198]) {
      const strap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.135, 0.135, 0.062, 24, 1, true, -Math.PI / 2, Math.PI),
        trim,
      );
      strap.rotation.x = -Math.PI / 2;
      strap.scale.z = 0.9;
      strap.position.set(0, -drop + 0.065, z);
      foot.add(strap);
    }
    return;
  }
  if (style === 'heels') {
    block(0.09, 0.121, 0.083, -drop + 0.0605, -0.093, dark, 0.019);
    block(0.266, 0.087, 0.22, -drop + 0.0435, 0.218, dark, 0.042);
    block(0.255, 0.114, 0.395, -drop + 0.135, 0.059, upper, 0.053).rotation.x = 0.29;
    block(0.26, 0.09, 0.15, -drop + 0.096, 0.232, upper, 0.041);
    return;
  }
  const soleH = platforms ? 0.112 : isCombat ? 0.084 : flats ? 0.036 : 0.068;
  block(
    0.3,
    soleH,
    0.5,
    -drop + soleH / 2,
    0.085,
    boots || formal || platforms ? dark : sole,
    Math.min(0.03, soleH * 0.45),
  );

  if (flats) {
    block(0.275, 0.103, 0.445, -drop + 0.076, 0.082, upper, 0.05);
    const instep = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), skin);
    instep.scale.set(0.089, 0.069, 0.12);
    instep.position.set(0, -0.066, 0.027);
    foot.add(instep);
    for (const side of [-1, 1]) {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.009, 8, 20), trim);
      bow.rotation.x = 1.05;
      bow.scale.y = 0.64;
      bow.position.set(side * 0.034, -drop + 0.135, 0.186);
      foot.add(bow);
    }
    return;
  }

  block(
    0.298,
    0.032,
    0.492,
    -drop + soleH + 0.012,
    0.085,
    boots ? (isFantasy ? trim : leather) : sport || platforms ? trim : white,
    0.015,
  );
  block(0.284, platforms ? 0.14 : 0.152, 0.455, -drop + soleH + 0.066, 0.08, material, 0.074);

  if (boots || high) {
    const shaftH = isCombat || isFantasy ? 0.255 : isAnkle ? 0.16 : 0.19;
    block(0.326, shaftH, 0.3, -drop + soleH + 0.11 + shaftH * 0.35, 0, material, 0.056);
    block(
      0.334,
      0.056,
      0.31,
      -drop + soleH + 0.11 + shaftH * 0.72,
      0,
      isFantasy ? trim : boots ? dark : white,
      0.025,
    );
    if (isFantasy) {
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.04), trim);
      buckle.position.set(0, -drop + soleH + 0.21, 0.16);
      foot.add(buckle);
    }
  }

  if (!formal) {
    block(0.16, 0.076, 0.18, -drop + soleH + 0.12, 0.158, material, 0.03).rotation.x = 0.64;
  }
  if (high || style === 'sneakers') {
    block(0.266, 0.118, 0.165, -drop + soleH + 0.058, 0.238, white, 0.048);
  }
  if (formal) {
    block(0.26, 0.088, 0.186, -drop + soleH + 0.068, 0.225, leather, 0.044);
    block(0.236, 0.04, 0.175, -drop + 0.02, -0.09, dark, 0.015);
    return;
  }

  const laceCount = isCombat ? 4 : 3;
  for (let i = 0; i < laceCount; i++) {
    const y = -drop + soleH + 0.128 + 0.027 * i;
    const z = 0.214 - 0.025 * i;
    cord(
      foot,
      [v(-0.074, y, z), v(0, y + 0.015, z + 0.015), v(0.074, y, z)],
      0.011,
      isCombat ? trim : boots ? dark : sport || high ? white : style === 'sneakers' ? dark : trim,
    );
  }
}
