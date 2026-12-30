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
  private indices: number[] = [];

  ring(count: number, first: boolean, sample: (u: number) => [V, THREE.Color]) {
    const start = this.positions.length / 3;
    for (let i = 0; i < count; i++) {
      const [p, c] = sample(i / count * tau);
      this.positions.push(p.x, p.y, p.z);
      this.colors.push(c.r, c.g, c.b);
      if (first) continue;
      const a = start + i, b = start + (i + 1) % count;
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
        const p = center.clone().addScaledVector(across, width * k * Math.cos(a))
          .addScaledVector(out, depth * k * Math.sin(a));
        return [p, dye.clone().multiplyScalar(0.68 + 0.39 * Math.sin(Math.PI * t) + glint * 0.16)];
      });
    }
  }

  addTo(group: THREE.Group, mat: THREE.Material) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    group.add(new THREE.Mesh(geo, mat));
  }
}

export function sculptHair(
  group: THREE.Group, style: string, color: string, accent: string, surface: Surface,
  highlight?: string, accessory?: string
) {
  const base = new THREE.Color(color);
  const tips = highlight && highlight !== 'none' ? new THREE.Color(highlight) : undefined;
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.57 });
  const tieMat = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.32, metalness: 0.35 });
  const hair = new HairMesh();
  const hat = accessory === 'cap' || accessory === 'beanie';
  const fade = style === 'undercut' || style === 'mohawk';
  const curls = style === 'curly' || style === 'afro';
  const long = ['long', 'bob', 'waves', 'dreads'].includes(style);
  const shade = (i: number) => base.clone().multiplyScalar(1.04 + Math.sin(i * 43.2) * 0.25);

  // A fitted hairline with recessed temples, short sideburns and a low nape.
  const edge = (angle: number) => {
    const front = Math.cos(angle);
    return 91 - 29 * front - 4 * Math.cos(2 * angle)
      + 8 * Math.exp(-(((front - 0.32) / 0.13) ** 2)) + Math.sin(angle * 7) * 1.6;
  };
  for (let i = 0; i <= 34; i++) {
    const f = i / 34;
    hair.ring(128, i === 0, (a) => {
      const angle = -a + (1 - f) * 0.32;
      const groove = Math.cos(27 * a) * 0.6 + Math.cos(43 * a) * 0.4;
      const lift = (hat || fade ? 0.024 : 0.092 + 0.012 * groove * f) * (1 - f ** 18) - 0.008 * f ** 18;
      const p = surface(f * edge(angle), angle * 360 / tau, lift);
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
    const bob = style === 'bob', locs = style === 'dreads', waves = style === 'waves';
    const count = locs ? 17 : 23;
    for (let i = 0; i < count; i++) {
      const angle = 56 + i * 248 / (count - 1);
      const a = angle * tau / 360;
      const length = (bob ? 0.98 : locs ? 1.15 : 1.65) + Math.sin(i * 7.3) * (bob ? 0.04 : 0.14);
      const point = (y: number, radius: number, bend = 0) =>
        v(Math.sin(a + bend) * radius, y, Math.cos(a + bend) * radius - 0.04);
      const points = [
        surface(hat ? 71 : 26, angle - 8, 0.025), surface(66, angle, 0.11),
        point(-0.16, 1.055, waves ? 0.1 : 0), point(-length * 0.5, waves ? 1.16 : 1.04, waves ? -0.1 : 0.035),
        point(-length * 0.78, bob ? 1.02 : 1.09, waves ? 0.12 : 0),
        point(-length, bob ? 0.82 : waves ? 1.19 : 0.94, -0.08),
      ];
      hair.lock(points, locs ? 0.115 : 0.205, locs ? 0.11 : 0.15, shade(i), tips, bob || locs);
      if (locs && i % 3 === 0) band(points[3], points[4].clone().sub(points[2]), 0.107);
    }
  }

  if (!hat && curls) {
    const afro = style === 'afro';
    for (let row = 0; row <= 5; row++) {
      const count = 1 + row * 4;
      for (let i = 0; i < count; i++) {
        const az = (i + row * 0.4) * 360 / count;
        const polar = row * 19 + Math.sin(i * 11) * 3;
        if (polar > edge(az * tau / 360) + 3) continue;
        const p = surface(polar, az, afro ? 0.27 : 0.105);
        p.y += 0.09 * Math.max(0, Math.cos(az * tau / 360));
        const r = (afro ? 0.34 : 0.246) * (1 + 0.14 * Math.sin(i * 3.8 + row));
        const curl = shade(i + row);
        if (tips) curl.lerp(tips, row * 0.14);
        for (let j = 0; j <= 12; j++) {
          const b = j * Math.PI / 12;
          hair.ring(16, j === 0, a => {
            const ripple = Math.sin(5 * a + b * 3) * Math.sin(b);
            const d = v(-Math.sin(a) * Math.sin(b), Math.cos(b), Math.cos(a) * Math.sin(b));
            return [p.clone().addScaledVector(d, r * (1 + 0.085 * ripple)), curl.clone().multiplyScalar(0.9 + ripple * 0.17)];
          });
        }
      }
    }
  } else if (!hat && (style === 'spiky' || style === 'mohawk')) {
    const ridge = style === 'mohawk';
    for (let i = 0; i < (ridge ? 10 : 22); i++) {
      const az = ridge ? 0 : i * 137.5;
      const polar = ridge ? 55 - i * 18 : Math.min(12 + i * 3.1, 52 - 9 * Math.cos(az * tau / 360));
      const p = surface(polar, az, 0);
      const dir = p.clone().normalize().add(v(0.14, 0.6, -0.4)).normalize();
      hair.lock([p.clone().multiplyScalar(0.8), p.clone().addScaledVector(dir, 0.16),
        p.clone().addScaledVector(dir, 0.54 + 0.14 * Math.cos(i * 5)).add(v(0, 0.035, -0.15))],
        ridge ? 0.19 : 0.255, 0.24, shade(i), tips);
    }
  } else if (!hat && style === 'undercut') {
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.17;
      hair.lock([surface(58, i * 12, -0.06), v(x, 0.91, 0.72), v(x + 0.12, 1.21 - x * x * 0.5, 0.35),
        v(x + 0.21, 1.1 - x * x * 0.5, -0.2), surface(52, 172 - i * 10, 0.03)],
        0.21, 0.17, shade(i), tips);
    }
  } else if (!hat) {
    // Overlapping swept fringe. Keep the central part clear of the brow line.
    const curtain = ['curtains', 'waves', 'long', 'bun', 'braids'].includes(style);
    for (const side of [-1, 1]) {
      const count = curtain ? 6 : side === 1 ? 7 : 3;
      for (let i = 0; i < count; i++) {
        const f = i / (count - 1);
        const part = curtain ? 0 : -24;
        const az = part + side * (curtain ? 17 + 53 * f : 12 + (side === 1 ? 77 : 41) * f);
        const y = (curtain ? 62 : 63) + f * f * (curtain ? 39 : 27) + Math.cos(i * 4) * 3;
        hair.lock([surface(12 + 16 * f, part, -0.04), surface(36, az * 0.57, 0.118),
          surface(49 + f * 11, az * 0.83, 0.148), surface(y - 7, az, 0.106),
          surface(y, az - side * 4, 0.062)], 0.18 + f * 0.045, 0.128, shade(i + side), tips);
      }
    }
  }
  hair.addTo(group, material);

  if (!hat && (style === 'bun' || style === 'twinbuns')) {
    for (const side of style === 'bun' ? [0] : [-1, 1]) {
      const center = surface(side ? 39 : 19, side ? side * 76 : 180, 0.245);
      const r = side ? 0.37 : 0.42;
      band(center.clone().multiplyScalar(0.85), center, r * 0.86);
      const bun = new THREE.SphereGeometry(r, 64, 32);
      const attr = bun.getAttribute('position');
      for (let i = 0; i < attr.count; i++) {
        const p = new THREE.Vector3().fromBufferAttribute(attr, i);
        const groove = Math.sin(Math.atan2(p.z, p.x) * 11 + p.y * 7);
        p.multiplyScalar(1 + 0.05 * groove * (1 - (p.y / r) ** 2));
        attr.setXYZ(i, p.x, p.y, p.z);
      }
      bun.computeVertexNormals();
      const mesh = new THREE.Mesh(bun, new THREE.MeshStandardMaterial({ color: tips || base, roughness: 0.53 }));
      mesh.position.copy(center);
      group.add(mesh);
    }
  }

  // Separate pivots let the tied hair trail the head during turns and steps.
  const braids = style === 'braids';
  if (braids || style === 'ponytail') {
    for (const side of braids ? [-1, 1] : [0]) {
      const pivot = new THREE.Group();
      pivot.name = 'hairSwing';
      pivot.position.copy(surface(braids ? 103 : hat ? 89 : 48, side ? side * 79 : 180, 0.065));
      group.add(pivot);
      const tail = new HairMesh();
      if (braids) {
        for (let i = 0; i < 3; i++) {
          const points = Array.from({ length: 19 }, (_, j) => {
            const a = i * tau / 3 + j * 0.84;
            const radius = (1 - j / 21) * 0.105;
            return v(side * j * 0.004 + radius * Math.cos(a), -j * 0.082, j * 0.008 + radius * Math.sin(a));
          });
          tail.lock(points, 0.094, 0.094, shade(i), tips, true);
        }
        band(v(side * 0.061, -1.22, 0.12), v(0, 1, 0), 0.09, pivot);
      } else {
        for (let i = -2; i <= 2; i++) {
          const x = i * 0.106;
          tail.lock([v(0, 0, 0), v(x, 0.22, -0.36), v(x, -0.14, -0.71),
            v(x * 1.12, -0.82, -0.67), v(x * 1.25, -1.4 + x, -0.91)], 0.17, 0.22, shade(i), tips);
        }
        band(pivot.position.clone().add(v(0, 0.105, -0.15)), v(0, 0.5, -1), 0.23);
      }
      tail.addTo(pivot, material);
    }
  }
}
