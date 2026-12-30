import * as THREE from 'three';

type V = THREE.Vector3;
type Surface = (polar: number, azimuth: number, lift: number) => V;
const tau = Math.PI * 2;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// Batch all the locks on a pivot into one indexed mesh. Each ring runs around
// the cross section, so the normals and highlight bands meet at the seam.
class HairMesh {
  private positions: number[] = [];
  private colors: number[] = [];
  private uv: number[] = [];
  private row = 0;
  private indices: number[] = [];

  ring(count: number, first: boolean, sample: (u: number) => [V, THREE.Color]) {
    const start = this.positions.length / 3;
    this.row = first ? 0 : this.row + 1;
    for (let i = 0; i < count; i++) {
      const [p, c] = sample((i / count) * tau);
      this.positions.push(p.x, p.y, p.z);
      this.uv.push(i * 0.044, this.row * 0.027);
      this.colors.push(c.r, c.g, c.b);
      if (first) continue;
      const a = start + i,
        b = start + ((i + 1) % count);
      this.indices.push(a - count, b - count, a, a, b - count, b);
    }
  }

  // Parallel transport keeps the oval section stable around bends and curls.
  lock(points: V[], width: number, depth: number, color: THREE.Color, tip?: THREE.Color, round = false) {
    const curve = new THREE.CatmullRomCurve3(points);
    const steps = points.length * 5;
    let tangent = curve.getTangent(0);
    const normal = points[0].clone().normalize();
    const across = normal.cross(tangent);
    if (across.lengthSq() < 0.001) across.crossVectors(v(1, 0, 0), tangent);
    across.normalize();
    const turn = new THREE.Quaternion();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const center = curve.getPoint(t);
      const next = curve.getTangent(t);
      across.applyQuaternion(turn.setFromUnitVectors(tangent, next));
      tangent = next;
      const out = tangent.clone().cross(across);
      const taper = Math.sin(Math.PI * t) ** (round ? 0.32 : 0.64) * (round ? 1 : 1.34 - 0.78 * t);
      const dye = color.clone();
      if (tip) dye.lerp(tip, THREE.MathUtils.smoothstep(t, 0.38, 1.0));
      this.ring(16, i === 0, (a) => {
        const glint = Math.cos(5 * a + 0.6 * t);
        const k = taper * (1 + glint * 0.035);
        const p = center
          .clone()
          .addScaledVector(across, width * k * Math.cos(a))
          .addScaledVector(out, depth * k * Math.sin(a));
        return [p, dye.clone().multiplyScalar(0.68 + 0.39 * Math.sin(Math.PI * t) + glint * 0.16)];
      });
    }
  }

  addTo(group: THREE.Group, mat: THREE.Material) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    group.add(new THREE.Mesh(geo, mat));
  }
}

// Deterministic fine fibres along each lock, cached once for all avatars.
const size = 256;
let cachedFibreMap: THREE.DataTexture | undefined;
function makeFibres() {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const t = (y / size) * tau;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * tau + Math.sin(t) * 0.01;
      const value = Math.round(
        187 +
          29 * Math.sin(67 * u) +
          24 * Math.cos(97 * u + Math.sin(t)) +
          11 * Math.sin(113 * u) +
          4 * Math.cos(7 * u + t),
      );
      const i = (y * size + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = value;
      data[i + 3] = 255;
    }
  }
  return data;
}

function fibreMap() {
  if (cachedFibreMap) return cachedFibreMap;
  const map = new THREE.DataTexture(makeFibres(), size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  map.userData.shared = true;
  cachedFibreMap = map;
  return map;
}

export function sculptHair(
  group: THREE.Group,
  style: string,
  color: string,
  accent: string,
  surface: Surface,
  highlight?: string,
  accessory?: string,
  backGear?: string,
) {
  const base = new THREE.Color(color);
  const tips = highlight && highlight !== 'none' ? new THREE.Color(highlight) : undefined;
  const material = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    map: fibreMap(),
    roughness: 0.57,
    specularIntensity: 0.53,
    sheen: 0.25,
    sheenRoughness: 0.52,
    sheenColor: base.clone().lerp(new THREE.Color(0xffddbd), 0.14),
  });
  const packed = backGear && !['none', 'hoverdrone', 'star'].includes(backGear);
  const phones = accessory === 'headphones';
  const headpiece = ['goggles', 'hairbow', 'crown', 'tiara', 'catears', 'headband', 'samurai'].includes(
    accessory || '',
  );
  const eyewear = ['glasses', 'sunglasses', 'visor', 'goggles', 'monocle'].includes(accessory || '');
  const volume = phones || headpiece ? 0.65 : 1;
  const tieMat = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.32, metalness: 0.35 });
  const hair = new HairMesh();
  const hat = accessory === 'cap' || accessory === 'beanie' || accessory === 'fedora';
  const fade = style === 'undercut' || style === 'mohawk' || style === 'quiff';
  const curls = style === 'curly' || style === 'afro' || style === 'short_curly';
  const long = ['long', 'shoulder', 'bob', 'waves', 'dreads'].includes(style);
  const shade = (i: number) => base.clone().multiplyScalar(1.04 + Math.sin(i * 43.2) * 0.25);

  // A fitted hairline with recessed temples, short sideburns and a low nape.
  const edge = (angle: number) => {
    const front = Math.cos(angle);
    return (
      91 -
      29 * front -
      4 * Math.cos(2 * angle) +
      8 * Math.exp(-(((front - 0.32) / 0.13) ** 2)) +
      Math.sin(angle * 7) * 1.6
    );
  };
  for (let i = 0; i <= 34; i++) {
    const f = i / 34;
    hair.ring(128, i === 0, (a) => {
      const angle = -a + (1 - f) * 0.32;
      const groove = Math.cos(27 * a) * 0.6 + Math.cos(43 * a) * 0.4;
      const lift = (hat || fade ? 0.024 : 0.092 + 0.012 * groove * f) * (1 - f ** 18) - 0.008 * f ** 18;
      const p = surface(f * edge(angle), (angle * 360) / tau, lift);
      const c = base.clone().multiplyScalar((fade ? 0.56 : 0.88) + 0.16 * groove * f);
      if (tips && !curls) c.lerp(tips, 0.32 * f ** 5);
      return [p, c];
    });
  }

  const band = (center: V, axis: V, radius: number, parent = group) => {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.036, 10, 32), tieMat);
    mesh.position.copy(center);
    mesh.quaternion.setFromUnitVectors(v(0, 0, 1), axis.clone().normalize());
    parent.add(mesh);
  };

  if (long) {
    const bob = style === 'bob',
      shoulder = style === 'shoulder',
      locs = style === 'dreads',
      waves = style === 'waves';
    const count = locs ? 17 : 23;
    for (let i = 0; i < count; i++) {
      const start = accessory === 'earrings' ? 107 : eyewear ? 69 : waves ? 59 : 61;
      const angle = start + (i * (360 - 2 * start)) / (count - 1);
      const a = (angle * tau) / 360;
      const back = THREE.MathUtils.smoothstep(-Math.cos(a), 0.02, 0.83);
      const looseLength =
        (bob ? 0.96 : shoulder ? 1.24 : locs ? 1.38 : waves ? 2.18 + 0.09 * Math.sin(i * 2.2) : 2.0) +
        Math.sin(i * 7.3) * (bob ? 0.045 : 0.12);
      // Tuck the nape above the pack and sweep the longer ends over the shoulders.
      const length = packed
        ? THREE.MathUtils.lerp(looseLength, 0.666 + 0.077 * Math.cos(2 * a) + 0.041 * Math.sin(i * 9.3), back)
        : looseLength;
      const wave = waves
        ? (1 - 0.75 * back) * (0.84 + 0.16 * Math.cos(i * 2.72))
        : shoulder
          ? 0.35 * (1 - back)
          : 0;
      const point = (y: number, radius: number, bend = 0) => {
        const fall = THREE.MathUtils.smoothstep(-y, 0.09, length);
        const sweep = packed ? -Math.sign(Math.sin(a)) * (1 - back) * fall * 0.42 : 0;
        const fringe = 1 - THREE.MathUtils.smoothstep(Math.abs(Math.sin(a)), 0.78, 0.99);
        const side = Math.sign(Math.sin(a));
        const tuck = (1 - THREE.MathUtils.smoothstep(-y, 0.58, 1.14)) * 0.245;
        const drape = (1 - back) * THREE.MathUtils.smoothstep(-y, 0.59, 1.35);
        const d =
          a +
          bend +
          sweep +
          side * (tuck * (1 - back) - drape * 0.21 - wave * fringe * 0.1 * Math.sin(fall * 5));

        const r = radius - (packed ? back * fall * 0.295 : 0) + (packed ? (1 - back) * fall * 0.107 : 0);
        return v(Math.sin(d) * r, y, Math.cos(d) * r - 0.04);
      };
      const points = [
        surface(hat ? 49 : 19, angle - 12, 0.029),
        surface(53, angle - 6, hat ? 0.018 : 0.1),
        point(-0.16, 1.008, wave * 0.04),
        point(-length * 0.37, 1.0 - 0.035 * wave, -Math.sign(Math.sin(a)) * 0.03 * wave),
        point(-length * 0.53, 1.0 - 0.082 * wave, -Math.sign(Math.sin(a)) * 0.17 * wave),
        point(
          -length * 0.708,
          bob ? 1.02 : shoulder ? 1.04 : 1.035 + wave * 0.073,
          Math.sign(Math.sin(a)) * wave * 0.1,
        ),
        point(-length * 0.875, 0.99 - 0.105 * wave, -Math.sign(Math.sin(a)) * 0.19 * wave),
        point(
          -length,
          bob ? 0.84 : shoulder ? 0.9 : 0.91 + 0.075 * wave,
          -Math.sign(Math.sin(a)) * 0.16 * (1 - back),
        ),
      ];
      hair.lock(points, locs ? 0.114 : 0.178, locs ? 0.104 : 0.117, shade(i), tips, bob || locs || shoulder);
      if (!locs && i % 2 === 0) {
        const streak = points.map((p, j) =>
          p.clone().add(v(Math.sin(a) * 0.092 + Math.cos(j) * 0.022, -0.04, Math.cos(a) * 0.093)),
        );
        hair.lock(streak, 0.034, 0.035, shade(i + 2).multiplyScalar(1.36), tips);
      }
      if (locs && i % 3 === 0) band(points[3], points[4].clone().sub(points[2]), 0.107);
    }
  }

  if (!hat && curls) {
    const afro = style === 'afro';
    const shortCurly = style === 'short_curly';
    for (let row = 0; row <= (shortCurly ? 4 : 5); row++) {
      const count = 1 + row * 4;
      for (let i = 0; i < count; i++) {
        const az = ((i + row * 0.4) * 360) / count;
        const polar = row * (shortCurly ? 16 : 19) + Math.sin(i * 11) * 3;
        if (polar > edge((az * tau) / 360) + (shortCurly ? -2 : 3)) continue;
        const p = surface(polar, az, (afro ? 0.27 : shortCurly ? 0.068 : 0.105) * volume);
        p.y += (shortCurly ? 0.05 : 0.09) * Math.max(0, Math.cos((az * tau) / 360));
        const r =
          (afro ? 0.34 : shortCurly ? 0.17 : 0.23) *
          (0.57 + volume * 0.43) *
          (1 + 0.14 * Math.sin(i * 3.8 + row));
        const curl = shade(i + row);
        if (tips) curl.lerp(tips, row * 0.14);
        if (!afro) {
          const axis = p.clone().normalize();
          const u = v(0, 0, 1).cross(axis).normalize();
          const w = axis.clone().cross(u);
          const coil = Array.from({ length: 9 }, (_, j) => {
            const a = j * 1.03 + i * 0.77;
            return p
              .clone()
              .addScaledVector(axis, Math.sin((j * Math.PI) / 8) * r * 0.4)
              .addScaledVector(u, Math.cos(a) * r * 0.65)
              .addScaledVector(w, Math.sin(a) * r * 0.65);
          });
          hair.lock(coil, r * 0.49, r * 0.54, curl, tips, true);
        }
        for (let j = 0; j <= 12; j++) {
          const b = (j * Math.PI) / 12;
          hair.ring(16, j === 0, (a) => {
            const ripple = Math.sin(5 * a + b * 3) * Math.sin(b);
            const d = v(-Math.sin(a) * Math.sin(b), Math.cos(b), Math.cos(a) * Math.sin(b));
            return [
              p.clone().addScaledVector(d, r * ((afro ? 1 : 0.8) + 0.085 * ripple)),
              curl.clone().multiplyScalar(0.9 + ripple * 0.17),
            ];
          });
        }
      }
    }
  } else if (!hat && (style === 'spiky' || style === 'mohawk')) {
    const ridge = style === 'mohawk';
    for (let i = 0; i < (ridge ? 10 : 22); i++) {
      const az = ridge ? 0 : i * 137.5;
      const polar = ridge ? 55 - i * 18 : Math.min(12 + i * 3.1, 52 - 9 * Math.cos((az * tau) / 360));
      const p = surface(polar, az, 0);
      const dir = p
        .clone()
        .normalize()
        .add(v(0.14, 0.6, -0.4))
        .normalize();
      hair.lock(
        [
          p.clone().multiplyScalar(0.8),
          p.clone().addScaledVector(dir, 0.16),
          p
            .clone()
            .addScaledVector(dir, volume * (0.54 + 0.14 * Math.cos(i * 5)))
            .add(v(0, 0.035, -0.15)),
        ],
        ridge ? 0.19 : 0.255,
        0.24,
        shade(i),
        tips,
      );
    }
  } else if (!hat && (style === 'undercut' || style === 'quiff')) {
    // Sleek sculpted sweep rising smoothly off the tapered fade (no sausage roll!)
    const isQuiff = style === 'quiff';
    for (let i = 0; i < 15; i++) {
      const f = i / 14;
      const x = f * 1.12 - 0.56;
      const arch = Math.sin(f * Math.PI);
      const lift = (isQuiff ? 0.19 : 0.13) * arch * volume + 0.03 * Math.cos(i * 3.1);
      const sideSweep = isQuiff ? 0.08 * (f - 0.5) : 0.18 * arch;
      hair.lock(
        [
          surface(56 + 6 * Math.abs(f - 0.5), -44 + 88 * f, 0.01),
          v(x * 0.92, 0.72 + lift * 0.55 - x * x * 0.28, 0.72 - x * x * 0.58 + (isQuiff ? 0.08 : 0.02)),
          v(x * 0.96 + sideSweep * 0.5, 0.88 + lift - x * x * 0.42, 0.42 - x * x * 0.3),
          v(x * 0.95 + sideSweep, 0.98 + lift * 0.55 - x * x * 0.48, -0.08),
          v(x * 0.88 + sideSweep * 0.5, 0.89 - x * x * 0.46, -0.48),
          surface(58, 214 - 72 * f, 0.015),
        ],
        0.128,
        0.078,
        shade(i),
        tips,
      );
    }
  } else if (!hat) {
    // Staggered layers leave a readable part and softer, tapered ends.
    const curtain = [
      'curtains',
      'waves',
      'long',
      'shoulder',
      'bun',
      'messy_bun',
      'braids',
      'twin_ponytails',
    ].includes(style);
    for (const side of [-1, 1]) {
      const count = curtain ? 9 : side === 1 ? 12 : 5;
      for (let i = 0; i < count; i++) {
        const f = i / (count - 1);
        const part = curtain ? (style === 'waves' ? -8 : 0) : -31;
        const az = part + side * (curtain ? 12 + 61 * f : 12 + (side === 1 ? 94 : 36) * f);
        const temple = THREE.MathUtils.smoothstep(Math.abs(az), 36, 70);
        const end =
          62 +
          temple * (eyewear || accessory === 'earrings' ? 10 : 30) +
          Math.sin(4.2 * i) * 3.6 +
          (curtain ? 0 : 2);
        const lift = volume * (0.145 - 0.036 * f + Math.cos(i * 3.4) * 0.016);
        const points = [
          surface(11 + 14 * f, part - side * 9, 0.007),
          surface(30 + 10 * f, part * 0.53 + az * 0.47, lift * 0.7),
          surface(45 + 7 * f, part * 0.35 + az * 0.65, lift * 1.08),
          surface(end - 10, az - side * 6, lift),
          surface(end, az + side * 3, 0.059),
        ];
        hair.lock(points, 0.134 + f * 0.016, 0.082, shade(i + side), tips);
        if (i % 2 === 0) {
          const fine = points.map((p, j) => p.clone().multiplyScalar(1 + 0.082 * Math.sin(j * 0.77)));
          fine[4].y -= 0.045;
          hair.lock(fine, 0.025, 0.022, shade(i).multiplyScalar(1.25), tips);
        }
      }
    }
  }

  const braids = style === 'braids';
  // Gather the hair behind each ear, inside the fitted cap. Keep the roots
  // on the skull while the plaits swing from the same point.
  const braidRoot = (side: number) => surface(93, side * (phones ? 122 : 110), 0.012);
  if (braids) {
    for (const side of [-1, 1]) {
      const root = braidRoot(side);
      for (let i = 0; i < 5; i++) {
        const az = side * (84 + i * 21);
        hair.lock(
          [
            surface(hat ? 71 : 27, az, hat ? -0.05 : 0.01),
            surface(hat ? 78 : 59, az, hat ? 0 : 0.069),
            surface(83, side * (100 + i * 11), hat ? 0.04 : 0.085),
            root.clone().add(v(side * 0.08, -0.045, 0)),
            root.clone().add(v(side * 0.105, -0.21, 0.03)),
          ],
          0.178,
          0.09,
          shade(i + side),
        );
      }
    }
  }
  hair.addTo(group, material);

  if (!hat && (style === 'bun' || style === 'twinbuns' || style === 'messy_bun')) {
    const isMessy = style === 'messy_bun';
    for (const side of style === 'twinbuns' ? [-1, 1] : [0]) {
      const center = surface(
        side ? 39 : headpiece ? 54 : 19,
        side ? side * (headpiece || phones ? 126 : 76) : 180,
        0.245,
      );
      const r = side ? 0.36 : isMessy ? 0.44 : 0.41;
      band(center.clone().multiplyScalar(0.85), center, r * 0.84);
      const bun = new THREE.SphereGeometry(r, 48, 28);
      const attr = bun.getAttribute('position');
      for (let i = 0; i < attr.count; i++) {
        const p = new THREE.Vector3().fromBufferAttribute(attr, i);
        const groove = Math.sin(Math.atan2(p.z, p.x) * (isMessy ? 7 : 11) + p.y * (isMessy ? 9 : 7));
        p.multiplyScalar(1 + (isMessy ? 0.11 : 0.05) * groove * (1 - (p.y / r) ** 2));
        attr.setXYZ(i, p.x, p.y, p.z);
      }
      bun.computeVertexNormals();
      const mesh = new THREE.Mesh(
        bun,
        new THREE.MeshStandardMaterial({ color: tips || base, roughness: 0.53 }),
      );
      mesh.position.copy(center);
      group.add(mesh);
      if (isMessy) {
        // Playful loose face-framing wisps
        const wisps = new HairMesh();
        for (const ws of [-1, 1]) {
          wisps.lock(
            [surface(58, ws * 68, 0.05), surface(76, ws * 74, 0.11), surface(92, ws * 68, 0.13)],
            0.052,
            0.042,
            shade(ws + 3),
            tips,
          );
        }
        wisps.addTo(group, material);
      }
    }
  }

  // Separate pivots let the tied hair trail the head during turns and steps.
  const twinTails = style === 'twin_ponytails';
  if (braids || twinTails || style === 'ponytail') {
    for (const side of braids || twinTails ? [-1, 1] : [0]) {
      const pivot = new THREE.Group();
      pivot.name = 'hairSwing';
      pivot.position.copy(
        braids
          ? braidRoot(side)
          : surface(
              hat ? 89 : twinTails ? 58 : 48,
              twinTails ? side * (hat ? 115 : 94) : 180,
              hat ? 0.01 : 0.04,
            ),
      );
      group.add(pivot);
      const tail = new HairMesh();
      if (braids) {
        // Curve forward over the shoulders and seat the tie on the same path.
        const center = (t: number) => {
          const sweep = THREE.MathUtils.smoothstep(t, 0.1, 0.85);
          const x = 0.125 * THREE.MathUtils.smoothstep(t, 0, 0.17) - 0.13 * sweep;
          return v(side * x, -1.68 * t, (0.47 - pivot.position.z) * sweep);
        };
        for (let i = 0; i < 3; i++) {
          const points = Array.from({ length: 23 }, (_, j) => {
            const t = j / 22;
            const a = (i * tau) / 3 + j * 0.84;
            const radius = 0.105 * (1 - 0.86 * t) * THREE.MathUtils.smoothstep(t, 0, 0.14);
            return center(t).add(v(radius * Math.cos(a), 0, radius * Math.sin(a)));
          });
          tail.lock(points, 0.094, 0.094, shade(i), tips, true);
        }
        band(center(0.84), center(0.86).sub(center(0.82)), 0.09, pivot);
      } else if (twinTails) {
        for (let i = -1; i <= 1; i++) {
          const z = i * 0.075;
          tail.lock(
            [
              v(0, 0, 0),
              v(side * 0.28, hat ? 0.05 : 0.18, z - 0.08),
              v(side * 0.46, -0.32, z - 0.12),
              v(side * 0.5, -0.92, z - 0.06),
              v(side * 0.44, -1.32 + Math.abs(i) * 0.1, z - 0.16),
            ],
            0.135,
            0.145,
            shade(i + side * 2),
            tips,
          );
        }
        band(v(side * 0.12, hat ? 0.03 : 0.08, -0.02), v(side, hat ? 0.2 : 0.65, -0.25), 0.14, pivot);
      } else {
        for (let i = -2; i <= 2; i++) {
          const x = i * 0.106;
          tail.lock(
            [
              v(0, 0, 0),
              v(x, 0.22, -0.36),
              v(x, -0.14, -0.71),
              v(x * 1.12, -0.82, packed ? -0.98 : -0.67),
              v(x * 1.25, -1.4 + x, packed ? -1.22 : -0.91),
            ],
            0.17,
            0.22,
            shade(i),
            tips,
          );
        }
        band(v(0, 0.115, -0.16), v(0, 0.65, -1), 0.19, pivot);
      }
      tail.addTo(pivot, material);
    }
  }
}
