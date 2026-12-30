import * as THREE from 'three';
import { BASE_SHOULDER_X, BASE_SHOULDER_Y, getBodyProfile } from './AvatarAnatomy';
import { buildSculptedHand } from './AvatarHands';

type Profile = ReturnType<typeof getBodyProfile>;
type Material = THREE.MeshStandardMaterial;

export function makeArm(
  side: -1 | 1,
  profile: Profile,
  style: string,
  loose: boolean,
  short: boolean,
  bare: boolean,
  puff: boolean,
  skin: Material,
  cloth: Material,
  trim: Material,
  glove: Material,
) {
  const shoulder = new THREE.Group(),
    forearm = new THREE.Group();
  const { upper, lower, armThickness: build } = profile;
  shoulder.name = side === 1 ? 'left shoulder' : 'right shoulder';
  shoulder.position.set(
    side * BASE_SHOULDER_X * profile.shoulderWidth,
    (BASE_SHOULDER_Y + 0.014 - 0.051 * profile.shoulderSlope) * profile.torso,
    0,
  );
  forearm.position.y = -upper;
  shoulder.add(forearm);
  const bell = style === 'robe' || style === 'kimono';
  const ease = bare ? 1 : loose ? 1.18 : 1.08;
  const cap = (puff ? 0.161 : 0.112 * ease) * build;
  const elbow = 0.074 * (short ? 1 : ease) * build;
  const wrist = (bell ? 0.155 : loose ? 0.089 : short || bare ? 0.051 : 0.071) * build;
  const sleeveEnd = upper * 0.54;
  const end = upper + lower;

  // A single ring loft crosses the elbow. Each ring rotates through a
  // fraction of the joint quaternion around the same unscaled elbow pivot.
  const rows = [
    [-cap, 0],
    [-cap * 0.92, cap * 0.41],
    [-cap * 0.68, cap * 0.74],
    [-cap * 0.32, cap * 0.94],
    [0, cap],
    [upper * 0.14, cap * 0.97],
    [sleeveEnd * 0.71, cap * (puff ? 0.98 : 0.86)],
    [sleeveEnd, short ? cap * 0.81 : cap * 0.83],
    [sleeveEnd + 0.001, short ? 0.091 * build : cap * 0.83],
    [upper * 0.685, elbow * 1.12],
    [upper - 0.082, elbow * 1.04],
    [upper - 0.043, elbow],
    [upper, elbow],
    [upper + 0.043, elbow * 1.02],
    [upper + 0.082, elbow * 1.09],
    [upper + lower * 0.29, elbow * 1.15],
    [upper + lower * 0.42, elbow * 1.13],
    [upper + lower * 0.62, bell ? wrist * 0.88 : elbow * 0.94],
    [end - 0.08, wrist * 1.06],
    [end - 0.025, wrist],
    [end, wrist * 0.96],
    [end + 0.022, wrist * 0.7],
    [end + 0.028, 0],
  ];
  const seg = 20;
  const geometry = new THREE.LatheGeometry(
    rows
      .slice()
      .reverse()
      .map(([d, r]) => new THREE.Vector2(r, -d)),
    seg,
  );
  const pos = geometry.attributes.position as THREE.BufferAttribute;
  const norm = geometry.attributes.normal as THREE.BufferAttribute;
  const rest = pos.array.slice(),
    normals = norm.array.slice();
  const mesh = new THREE.Mesh(geometry, short ? [cloth, skin] : bare ? skin : cloth);
  if (short) {
    const fabric: number[] = [],
      visible: number[] = [];
    const index = geometry.index!;
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i),
        b = index.getX(i + 1),
        c = index.getX(i + 2);
      (Math.min(pos.getY(a), pos.getY(b), pos.getY(c)) < -sleeveEnd - 0.002 ? visible : fabric).push(a, b, c);
    }
    geometry.setIndex(fabric.concat(visible));
    geometry.addGroup(0, fabric.length, 0);
    geometry.addGroup(fabric.length, visible.length, 1);
  }
  mesh.frustumCulled = false;
  shoulder.add(mesh);
  const last = new THREE.Quaternion(),
    q = new THREE.Quaternion(),
    v = new THREE.Vector3();
  const weights = rows
    .slice()
    .reverse()
    .map(([d]) => THREE.MathUtils.smoothstep(d - upper, -0.155, 0.155));
  shoulder.userData.deform = () => {
    if (1 - Math.abs(last.dot(forearm.quaternion)) < 1e-8) return;
    last.copy(forearm.quaternion);
    weights.forEach((weight, j) => {
      if (!weight) return;
      q.identity().slerp(last, weight);
      for (let i = j; i < pos.count; i += rows.length) {
        v.fromArray(rest, i * 3);
        v.y += upper;
        v.applyQuaternion(q);
        pos.setXYZ(i, v.x, v.y - upper, v.z);
        v.fromArray(normals, i * 3).applyQuaternion(q);
        norm.setXYZ(i, v.x, v.y, v.z);
      }
    });
    pos.needsUpdate = norm.needsUpdate = true;
  };
  if (!bare) {
    const band = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.92, 0),
          new THREE.Vector2(1, 0),
          new THREE.Vector2(1.02, 0.014),
          new THREE.Vector2(1.02, 0.041),
          new THREE.Vector2(0.91, 0.044),
        ],
        24,
      ),
      trim,
    );
    const r = short ? cap * 0.84 : wrist * 1.05;
    band.scale.set(r, 1, r);
    band.position.y = short ? -sleeveEnd : -lower + 0.006;
    (short ? shoulder : forearm).add(band);
  }
  const hand = buildSculptedHand(side, style === 'armor' ? glove : skin, 0.96 + 0.25 * (build - 1));
  hand.position.y = -lower;
  forearm.add(hand);
  shoulder.userData.restSpread = Math.max(
    0.137,
    Math.atan2(0.36 * profile.hipWidth + 0.108 * build - Math.abs(shoulder.position.x), upper + lower),
  );
  shoulder.userData.restY = shoulder.position.y;
  shoulder.userData.wrist = hand;
  return { shoulder, forearm };
}
