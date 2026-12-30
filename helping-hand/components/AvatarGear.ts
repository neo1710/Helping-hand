import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Mat = THREE.Material;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// Bake the fixed hardware into one draw per finish. Moving joints stay separate.
function assembly(parent: THREE.Group) {
  const batches = new Map<Mat, THREE.BufferGeometry[]>();
  function add(geo: THREE.BufferGeometry, mat: Mat, x: number, y: number, z: number, rotation = 0) {
    geo.rotateZ(rotation);
    geo.translate(x, y, z);
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat)!.push(geo.index ? geo.toNonIndexed() : geo);
  }
  function box(mat: Mat, x: number, y: number, z: number, w: number, h: number, d: number, radius = 0, angle = 0) {
    add(radius ? new RoundedBoxGeometry(w, h, d, 2, radius) : new THREE.BoxGeometry(w, h, d), mat, x, y, z, angle);
  }
  function disc(mat: Mat, x: number, y: number, z: number, r: number, depth: number) {
    add(new THREE.CylinderGeometry(r, r, depth, 16).rotateX(Math.PI / 2), mat, x, y, z);
  }
  function wire(mat: Mat, points: THREE.Vector3[], r: number) {
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), points.length * 4, r, 6), mat, 0, 0, 0);
  }
  function finish() {
    for (const [mat, pieces] of batches) {
      const geometry = mergeGeometries(pieces);
      parent.add(new THREE.Mesh(geometry, mat));
      for (const g of pieces) g.dispose();
    }
  }
  return { add, box, disc, wire, finish };
}

function finish(color: THREE.ColorRepresentation, roughness = 0.42, metalness = 0.05) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function cutout(shape: THREE.Shape, depth: number, bevel: number) {
  return new THREE.ExtrudeGeometry(shape, {
    depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 12,
  });
}

// Gear-local shirt surface. Recess each mount into the shirt to allow for torso taper.
export const BACK_PANEL_Z = -0.58;
const harnessY = -0.56;

export function backMount(group: THREE.Group, gear: string, shell: Mat, trim: Mat) {
  const rig = assembly(group);
  if (gear === 'butterfly' || gear === 'wings') {
    const butterfly = gear === 'butterfly';
    const y = butterfly ? -0.59 : -0.46;
    const z = butterfly ? -0.82 : BACK_PANEL_Z;
    rig.box(shell, 0, y, -0.54, 0.41, 0.29, 0.28, 0.05);
    for (const side of [-1, 1]) {
      rig.wire(shell, [v(side * 0.106, y, -0.61), v(side * 0.228, y, z), v(side * 0.35, y, z)], 0.062);
      rig.disc(trim, side * 0.31, y, z, 0.088, 0.1);
    }
  } else {
    const shield = gear === 'shield';
    const depth = shield ? 0.43 : 0.3;
    rig.box(shell, 0, harnessY, -0.38 - depth / 2, 0.44, 0.535, depth, 0.052);
    for (const side of [-1, 1]) {
      rig.wire(shell, [
        v(side * 0.27, harnessY - 0.36, -0.32),
        v(side * 0.189, harnessY - 0.14, -0.61),
        v(side * 0.199, harnessY + 0.12, -0.615),
        v(side * 0.34, harnessY + 0.32, -0.34),
      ], 0.047);
    }
  }
  rig.finish();
}

export function mountedSwords(group: THREE.Group, twin: boolean, shell: Mat, trim: Mat, glow: Mat) {
  const gold = finish(0xfbbf24, 0.25, 0.77);
  const grip = finish(0x111827, 0.78);
  backMount(group, twin ? 'blades' : 'katana', shell, trim);
  for (const side of twin ? [-1, 1] : [1]) {
    const sword = new THREE.Group();
    sword.name = twin ? 'blade' : 'katana';
    sword.position.set(0, harnessY, twin ? -0.757 - side * 0.04 : -0.734);
    sword.rotation.z = side * (twin ? 0.795 : 0.824);
    group.add(sword);
    const rig = assembly(sword);
    const guard = twin ? 1.008 : 1.044;
    const metal = twin ? trim : gold;
    rig.box(shell, 0, 0, 0, 0.113, guard * 2, 0.061, 0.016);
    rig.box(glow, twin ? 0 : -0.039, 0, -0.032, twin ? 0.064 : 0.025, 2 * guard - 0.04, 0.016);
    rig.box(metal, 0, -guard + 0.022, 0, 0.122, 0.057, 0.074, 0.012);
    // Two sleeves run from the harness through to the outer binding.
    for (const y of [-0.208, 0.208]) {
      const d = -sword.position.z - 0.637;
      rig.box(grip, 0, y, d / 2 - 0.034, 0.17, 0.119, d + 0.066, 0.017);
      rig.box(metal, 0, y, -0.067, 0.168, 0.034, 0.015);
    }
    if (twin) rig.box(shell, 0, guard, 0, 0.298, 0.079, 0.123, 0.025);
    else rig.add(new THREE.CylinderGeometry(0.142, 0.142, 0.059, 16), gold, 0, guard, 0);
    rig.add(new THREE.CylinderGeometry(0.057, 0.057, 0.498, 12), grip, 0, guard + 0.262, 0);
    for (let i = 0; i < 7; i++) {
      rig.add(new THREE.TorusGeometry(0.056, 0.012, 5, 12).rotateX(1.36), trim, 0, guard + 0.065 + i * 0.067, 0);
    }
    rig.add(new THREE.CylinderGeometry(0.067, 0.068, 0.06, 12), metal, 0, guard + 0.51, 0);
    rig.finish();
  }
}

export function electricGuitar(group: THREE.Group, tone: string) {
  const body = new THREE.Group();
  body.position.set(0.44, -1.13, -0.91);
  body.rotation.set(-0.21, Math.PI, -0.85, 'XYZ');
  group.add(body);
  const { add, box, disc, wire, finish: bake } = assembly(body);
  const lacquer = new THREE.MeshPhysicalMaterial({ color: tone, clearcoat: 0.9, roughness: 0.29, metalness: 0.13 });
  const cream = finish(0xffedcc);
  const ebony = finish(0x201a1b);
  const maple = finish(0xc68848);
  const nickel = finish(0xe4e7eb, 0.24, 0.82);
  const string = finish(0xf8fafc, 0.31, 0.46);
  const outline = new THREE.Shape();
  outline.moveTo(-0.08, 0.32);
  outline.bezierCurveTo(-0.28, 0.21, -0.22, 0.59, -0.34, 0.51);
  outline.bezierCurveTo(-0.54, 0.35, -0.26, 0.15, -0.39, -0.04);
  outline.bezierCurveTo(-0.69, -0.43, -0.33, -0.61, 0, -0.6);
  outline.bezierCurveTo(0.42, -0.59, 0.59, -0.36, 0.38, -0.04);
  outline.bezierCurveTo(0.22, 0.16, 0.51, 0.29, 0.33, 0.43);
  outline.bezierCurveTo(0.21, 0.5, 0.26, 0.19, 0.08, 0.32);
  outline.closePath();
  add(cutout(outline, 0.12, 0.034), lacquer, 0, 0, -0.07);

  const guard = new THREE.Shape();
  guard.moveTo(-0.18, 0.3);
  guard.bezierCurveTo(-0.44, 0.42, -0.14, 0.09, -0.3, -0.1);
  guard.bezierCurveTo(-0.51, -0.4, -0.19, -0.51, -0.14, -0.33);
  guard.bezierCurveTo(0.02, -0.12, 0.28, -0.23, 0.16, 0.25);
  guard.lineTo(0.09, 0.3);
  guard.closePath();
  add(cutout(guard, 0.008, 0.004), cream, 0, 0, 0.087);
  box(maple, 0, 0.934, 0.036, 0.196, 1.46, 0.12, 0.021);
  box(ebony, 0, 0.94, 0.106, 0.185, 1.43, 0.026, 0.009);
  box(cream, 0, 1.646, 0.128, 0.19, 0.035, 0.022);
  // Equal temperament fret spacing, measured from the bridge.
  for (let n = 1; n <= 21; n++) {
    const y = -0.3 + 1.946 * 2 ** (-n / 12);
    box(nickel, 0, y, 0.122, 0.183, 0.009, 0.007);
    if ([3, 5, 7, 9, 12, 15, 17].includes(n)) {
      const mid = y + (y + 0.3) * 0.029;
      for (const x of n === 12 ? [-0.044, 0.044] : [0]) disc(cream, x, mid, 0.121, 0.013, 0.005);
    }
  }
  const head = new THREE.Shape();
  head.moveTo(-0.086, 1.63);
  head.bezierCurveTo(-0.1, 1.79, -0.24, 2.12, -0.1, 2.14);
  head.bezierCurveTo(0, 2.16, 0.17, 2.16, 0.16, 2);
  head.lineTo(0.085, 1.63);
  head.closePath();
  add(cutout(head, 0.075, 0.012), maple, 0, 0, 0.018);
  box(nickel, 0, -0.292, 0.112, 0.257, 0.104, 0.058, 0.014);
  for (const y of [-0.131, 0.125]) {
    box(ebony, 0, y, 0.113, 0.298, 0.107, 0.033, 0.016);
    box(nickel, 0, y, 0.131, 0.251, 0.063, 0.012);
  }
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.033;
    const side = Math.sign(x);
    const y = 1.76 + Math.min(i, 5 - i) * 0.14;
    disc(nickel, side * 0.089, y, 0.114, 0.03, 0.047);
    box(nickel, side * 0.164, y, 0.056, 0.128, 0.021, 0.019);
    box(cream, side * 0.217, y, 0.056, 0.048, 0.076, 0.046, 0.017);
    box(ebony, x, -0.29, 0.14, 0.022, 0.053, 0.007);
    box(string, x * 0.885, 0.676, 0.15, 0.007 - 0.00044 * i, 1.95, 0.006, 0, x * 0.23 / 1.95);
    // String paths taper towards the nut and fan out to individual posts.
    wire(string, [v(x * 0.77, 1.65, 0.15), v(side * 0.089, y, 0.14)], 0.003);
  }
  for (const [x, y] of [[0.255, -0.14], [0.327, -0.27], [0.247, -0.39]]) {
    disc(ebony, x, y, 0.106, 0.048, 0.044);
    disc(nickel, x, y, 0.135, 0.037, 0.021);
  }
  for (const [x, y] of [[-0.24, 0.275], [-0.33, -0.28], [0.138, 0.216]]) disc(nickel, x, y, 0.101, 0.012, 0.009);
  bake();

  const mount = assembly(group);
  mount.box(ebony, 0, -0.79, -0.63, 0.31, 0.52, 0.46, 0.065, -0.73);
  mount.wire(ebony, [v(0.64, -1.5, -0.9), v(0.53, -0.71, -0.74), v(0.32, -0.36, -0.34)], 0.052);
  mount.finish();
}

export function trailPack(group: THREE.Group, tone: string) {
  const pack = new THREE.Group();
  pack.position.set(0, -0.85, -0.845);
  pack.rotation.y = Math.PI;
  group.add(pack);
  const { add, box, wire, disc, finish: bake } = assembly(pack);
  const canvas = finish(0x26344c, 0.83);
  const leather = finish(0x713822, 0.58);
  const webbing = finish(0x141823, 0.83);
  const buckle = finish(0xe2c39c, 0.24, 0.68);
  const flap = finish(tone, 0.69);
  box(webbing, 0, 0.08, -0.29, 0.56, 0.68, 0.27, 0.075);
  box(canvas, 0, 0, 0, 0.9, 1.01, 0.51, 0.155);
  box(leather, 0, -0.397, 0, 0.907, 0.237, 0.52, 0.094);
  box(flap, 0, 0.27, 0.229, 0.88, 0.352, 0.17, 0.079);
  box(canvas, 0, -0.18, 0.298, 0.688, 0.4, 0.182, 0.072);
  box(webbing, 0, -0.105, 0.394, 0.58, 0.028, 0.018);
  box(buckle, 0.177, -0.137, 0.408, 0.04, 0.093, 0.014, 0, -0.19);
  box(leather, 0, -0.243, 0.399, 0.126, 0.126, 0.014, 0, Math.PI / 4);
  for (const s of [-1, 1]) {
    const x = s * 0.264;
    box(leather, x, 0.189, 0.329, 0.091, 0.411, 0.028);
    box(buckle, x, 0.136, 0.35, 0.125, 0.108, 0.028, 0.012);
    box(webbing, x, 0.136, 0.37, 0.081, 0.061, 0.018);
    box(canvas, s * 0.46, -0.16, 0, 0.175, 0.41, 0.378, 0.062);
    box(flap, s * 0.47, -0.018, 0, 0.171, 0.079, 0.393, 0.03);
    wire(webbing, [v(x, 0.38, -0.176), v(s * 0.4, 0.51, -0.42), v(s * 0.499, 0.328, -0.6)], 0.051);
    disc(buckle, s * 0.025, -0.24, 0.411, 0.011, 0.015);
  }
  const roll = finish(0xb9632d, 0.78);
  const cylinder = (r: number, length: number) => new THREE.CylinderGeometry(r, r, length, 32).rotateZ(Math.PI / 2);
  add(cylinder(0.157, 1.01), roll, 0, 0.55, 0.094);
  for (const s of [-1, 1]) {
    add(cylinder(0.168, 0.092), leather, s * 0.266, 0.55, 0.094);
    for (const r of [0.059, 0.11]) add(new THREE.TorusGeometry(r, 0.009, 6, 24).rotateY(Math.PI / 2), leather, s * 0.506, 0.55, 0.094);
  }
  bake();
}

export function powerPack(group: THREE.Group, wide: boolean, tone: string, glow: Mat) {
  const rig = assembly(group);
  const shell = finish(0x263548, 0.31, 0.65);
  const steel = finish(0xb3c0ce, 0.28, 0.82);
  const trim = finish(tone, 0.34, 0.28);
  rig.box(shell, 0, -0.69, -0.53, 0.51, 0.61, 0.26, 0.06);
  rig.box(shell, 0, -0.77, -0.8, 0.74, 0.86, 0.39, 0.11);
  for (let i = 0; i < 5; i++) rig.box(steel, 0, -0.59 - i * 0.09, -1.01, 0.23, 0.033, 0.042, 0.009);
  for (const s of [-1, 1]) {
    const x = s * (wide ? 1.12 : 0.346);
    const y = wide ? -0.52 : -0.755;
    const z = wide ? -0.97 : -0.926;
    if (wide) {
      rig.box(shell, s * 0.726, -0.608, -0.89, 0.91, 0.215, 0.176, 0.046, s * 0.35);
      rig.box(trim, s * 0.726, -0.608, -0.98, 0.91, 0.056, 0.021, 0, s * 0.35);
    }
    rig.add(new THREE.CapsuleGeometry(0.2, 0.635, 10, 28), steel, x, y, z);
    for (const dy of [-0.27, 0.265]) rig.add(new THREE.CylinderGeometry(0.215, 0.215, 0.1, 28), shell, x, y + dy, z);
    rig.add(new THREE.CylinderGeometry(0.203, 0.203, 0.348, 28), trim, x, y, z);
    rig.add(new THREE.CylinderGeometry(0.144, 0.21, 0.19, 28), shell, x, y - 0.489, z);
    rig.add(new THREE.CylinderGeometry(0.208, 0.218, 0.054, 28), steel, x, y - 0.581, z);
    rig.wire(shell, [v(s * 0.15, -0.41, -0.87), v(x * 0.85, y + 0.55, z), v(x, y + 0.38, z)], 0.033);
    const jet = new THREE.Mesh(new THREE.ConeGeometry(0.145, 0.42, 22).rotateX(Math.PI).translate(0, -0.21, 0), glow);
    jet.position.set(x, y - 0.59, z);
    jet.name = 'jetFlame';
    group.add(jet);
  }
  rig.finish();
}
