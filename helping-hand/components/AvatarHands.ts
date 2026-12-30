import * as THREE from 'three';

export type HandPose =
  | 'relaxed'
  | 'open'
  | 'wave'
  | 'victory'
  | 'fist'
  | 'point'
  | 'thumb'
  | 'heart'
  | 'grip';
type Side = -1 | 1;
const digits = [
  ['index', 0.053, 0.137, 0.133, 0.0205, 0.095],
  ['middle', 0.016, 0.143, 0.146, 0.021, 0.022],
  ['ring', -0.022, 0.139, 0.135, 0.019, -0.052],
  ['pinky', -0.057, 0.129, 0.106, 0.0165, -0.156],
  ['thumb', 0.049, 0.058, 0.129, 0.026, 0.76],
] as const;

// Avatar faces +Z. Side is anatomical left (+X) or right (-X).
// In hand space +Y returns to wrist, -Y points to fingertips, +Z is palmar.
// Only the radial coordinates (thumb side) and spread angles change sign.
export function buildSculptedHand(side: Side, material: THREE.Material, scale: number) {
  const hand = new THREE.Group();
  hand.name = 'wrist';
  hand.scale.setScalar(scale);
  hand.rotation.y = (-side * Math.PI) / 2;
  hand.userData.side = side;
  const palm = new THREE.LatheGeometry(
    [
      [0, -0.16],
      [0.048, -0.157],
      [0.074, -0.144],
      [0.082, -0.116],
      [0.082, -0.09],
      [0.073, -0.065],
      [0.058, -0.027],
      [0.055, 0],
      [0.051, 0.024],
      [0, 0.043],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
    24,
  );
  const p = palm.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const heel = THREE.MathUtils.smoothstep(y, -0.098, 0);
    const pad = Math.exp(-(((side * x - 0.043) / 0.032) ** 2 + ((y + 0.085) / 0.05) ** 2));
    p.setXYZ(i, x, y, z * (0.39 + 0.42 * heel) + Math.max(0, z) * 0.32 * pad);
  }
  palm.computeVertexNormals();
  hand.add(new THREE.Mesh(palm, material));

  // One indexed surface for all five digits. Each ring follows its own point
  // on a three-link arc, so there are no separate caps or gaps at the joints.
  const geo = new THREE.BufferGeometry();
  const segments = 14;
  const rings = [
    [-0.08, 0.58],
    [0, 0.94],
    [0.17, 1],
    [0.36, 0.88],
    [0.45, 0.95],
    [0.54, 0.87],
    [0.66, 0.81],
    [0.74, 0.86],
    [0.83, 0.79],
    [0.91, 0.77],
    [0.954, 0.697],
    [0.986, 0.43],
    [1, 0.03],
  ];
  const count = segments * rings.length;
  const pos = new THREE.BufferAttribute(new Float32Array(count * digits.length * 3), 3).setUsage(
    THREE.DynamicDrawUsage,
  );
  const indices: number[] = [];
  digits.forEach(([name, x, y], d) => {
    const pivot = new THREE.Group();
    pivot.name = name;
    pivot.position.set(side * x, -y, d === 4 ? 0.016 : 0);
    hand.add(pivot);
    for (let j = 1; j < rings.length; j++)
      for (let k = 0; k < segments; k++) {
        const a = d * count + j * segments + k,
          b = a - k + ((k + 1) % segments);
        indices.push(a, b, a - segments, b, b - segments, a - segments);
      }
  });
  geo.setAttribute('position', pos);
  geo.setIndex(indices);
  const fingers = new THREE.Mesh(geo, material);
  fingers.name = 'fingers';
  fingers.frustumCulled = false;
  hand.add(fingers);
  const point = new THREE.Vector3();
  hand.userData.pose = (pose: HandPose, amount: number) => {
    let dirty = false;
    digits.forEach(([, , , length, radius, spread], d) => {
      const joint = hand.children[d + 1];
      const thumb = d === 4;
      const folded =
        pose === 'fist' ||
        pose === 'grip' ||
        pose === 'thumb' ||
        (pose === 'victory' && d >= 2) ||
        (pose === 'point' && d !== 0);
      const peace = pose === 'victory' && d < 2;
      const relaxed = pose === 'relaxed';
      const curl = thumb
        ? pose === 'thumb'
          ? 0.035
          : folded
            ? 1.14
            : relaxed
              ? 0.55
              : 0.25
        : folded
          ? pose === 'grip'
            ? 1
            : 1.32
          : relaxed
            ? 0.24 + d * 0.064
            : pose === 'heart'
              ? d === 0
                ? 0.16
                : 1.15
              : 0.062;
      const fan = thumb
        ? pose === 'thumb'
          ? 1.69
          : folded
            ? -0.49
            : pose === 'heart'
              ? 1.09
              : relaxed
                ? 0.49
                : 0.79
        : peace
          ? d === 0
            ? 0.29
            : -0.15
          : pose === 'heart' && d === 0
            ? -0.02
            : spread * (folded ? 0.12 : relaxed ? 0.48 : 1);
      const a = -curl,
        b = fan * side;
      if (joint.userData.ready && Math.abs(joint.rotation.x - a) + Math.abs(joint.rotation.z - b) < 0.0003)
        return;
      dirty = true;
      joint.userData.ready = true;
      joint.rotation.set(
        THREE.MathUtils.lerp(joint.rotation.x, a, amount),
        0,
        THREE.MathUtils.lerp(joint.rotation.z, b, amount),
        'ZXY',
      );
      let y = 0,
        z = 0,
        prev = 0;
      rings.forEach(([t, r], j) => {
        const bend = -joint.rotation.x * (thumb ? 0.48 : 1.91) * THREE.MathUtils.smoothstep(t, 0.29, 0.86);
        y -= Math.cos(bend) * (t - prev) * length;
        z += Math.sin(bend) * (t - prev) * length;
        prev = t;
        for (let k = 0; k < segments; k++) {
          const theta = (k * Math.PI * 2) / segments;
          const radial = Math.cos(theta) * radius * r;
          point
            .set(Math.sin(theta) * r * radius, y + Math.sin(bend) * radial, z + Math.cos(bend) * radial)
            .applyQuaternion(joint.quaternion)
            .add(joint.position);
          pos.setXYZ(d * count + j * segments + k, point.x, point.y, point.z);
        }
      });
    });
    if (dirty) {
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    }
  };
  hand.userData.pose('relaxed', 1);
  return hand;
}
