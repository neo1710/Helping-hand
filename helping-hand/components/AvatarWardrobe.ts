import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

type Point = [number, number];
type Material = THREE.Material;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function cord(parent: THREE.Object3D, path: THREE.Vector3[], radius: number, mat: Material) {
  const curve = new THREE.CatmullRomCurve3(path);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, radius, 8), mat);
  parent.add(tube);
  return tube;
}

// The shirt and its stitched panels use the same oval cross sections.
function radius(y: number) {
  return 0.526 + y * 0.094 + 0.013 * Math.sin(3.6 * y)
    + 0.008 * Math.sin(39 * y) * Math.exp(-((y - 0.16) ** 2) / 0.018);
}
function front(x: number, y: number, lift: number) {
  return v(x, y, Math.sqrt(Math.max(0, radius(y) ** 2 - x * x)) * 0.735 + lift);
}

export function garment(group: THREE.Group, fabric: Material) {
  const profile = [new THREE.Vector2(0, 0)];
  for (let i = 0; i <= 44; i++) {
    const y = i / 50;
    profile.push(new THREE.Vector2(radius(y), y));
  }
  profile.push(new THREE.Vector2(0.59, 0.93), new THREE.Vector2(0.48, 0.98), new THREE.Vector2(0, 1.04));
  const geo = new THREE.LatheGeometry(profile, 64);
  geo.scale(1, 1, 0.735);
  const attr = geo.getAttribute('position');
  const colors = [];
  for (let i = 0; i < attr.count; i++) {
    const y = attr.getY(i);
    const light = 0.98 - 0.45 * y ** 4 - 0.18 * Math.exp(-((y - 0.12) ** 2) / 0.002);
    colors.push(light, light, light);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const shirt = new THREE.Mesh(geo, fabric);
  shirt.userData.syncColor = 'outfit';
  group.add(shirt);
}

export function tailor(group: THREE.Group, style: string, fabric: Material, trim: Material,
  ink: Material, ivory: Material, metal: Material) {
  // Rows run bottom to top. Subdivide across the chest to follow its curvature.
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
    return cord(group, points.map(([x, y]) => front(x, y, lift)), width, mat);
  }
  function snap(x: number, y: number, mat: Material, r = 0.028) {
    const stud = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10), mat);
    stud.scale.z = 0.65;
    stud.position.copy(front(x, y, 0.043));
    group.add(stud);
  }
  const sides = [-1, 1];
  if (style === 'hoodie') {
    panel([[0.115, -0.34, 0.34], [0.19, -0.35, 0.35], [0.31, -0.232, 0.232], [0.4, -0.205, 0.205]], fabric, 0.026);
    seam([[-0.205, 0.398], [0, 0.398], [0.205, 0.398]], fabric, 0.013);
    seam([[-0.34, 0.12], [0, 0.12], [0.34, 0.12]], fabric, 0.014);
    for (const s of sides) {
      seam([[s * 0.34, 0.19], [s * 0.245, 0.294], [s * 0.205, 0.392]], ink, 0.022);
      seam([[s * 0.35, 0.2], [s * 0.257, 0.303], [s * 0.214, 0.4]], trim, 0.011, 0.049);
      seam([[s * 0.32, 0.886], [s * 0.45, 0.704], [s * 0.548, 0.6]], fabric, 0.014, 0.006);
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

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.385, 0.067, 12, 48), style === 'denim' ? fabric : trim);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.935;
  group.add(collar);
  if (style === 'sailor') {
    panel([[0.42, 0, 0], [0.88, -0.45, 0.45]], ivory);
    for (const s of sides) {
      seam([[0, 0.42], [s * 0.25, 0.64], [s * 0.46, 0.89]], trim, 0.042);
      seam([[0, 0.35], [s * 0.26, 0.58], [s * 0.51, 0.87]], ivory);
      const bow = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), trim);
      bow.scale.set(0.153, 0.082, 0.06);
      bow.rotation.z = s * 0.28;
      bow.position.set(s * 0.135, 0.46, 0.485);
      group.add(bow);
      seam([[0, 0.43], [s * 0.056, 0.29], [s * 0.128, 0.18]], trim, 0.036, 0.06);
    }
    snap(0, 0.435, metal, 0.067);
    return;
  }

  if (style === 'jacket') {
    panel([[0.06, -0.14, 0.14], [0.55, -0.145, 0.145], [0.9, -0.225, 0.225]], ivory);
    for (const s of sides) {
      seam([[s * 0.145, 0.06], [s * 0.145, 0.55], [s * 0.225, 0.9]], trim, 0.036);
      seam([[s * 0.293, 0.16], [s * 0.435, 0.354]], trim, 0.022);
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
      panel([[0.375, x, x], [0.43, x - 0.13, x + 0.13], [0.65, x - 0.13, x + 0.13]], fabric, 0.024);
      panel([[0.544, x, x], [0.59, x - 0.14, x + 0.14], [0.67, x - 0.14, x + 0.14]], trim, 0.042);
      seam([[x - 0.125, 0.61], [x - 0.125, 0.435], [x, 0.39], [x + 0.125, 0.435], [x + 0.125, 0.61]], ivory, 0.007);
      snap(x, 0.59, metal, 0.031);
      seam([[s * 0.05, 0.08], [s * 0.05, 0.46], [s * 0.05, 0.87]], ivory, 0.007);
      seam([[s * 0.1, 0.71], [s * 0.22, 0.76], [s * 0.52, 0.79]], trim, 0.018);
    }
    for (let i = 0; i < 5; i++) snap(0, 0.16 + i * 0.15, metal);
  } else {
    for (const s of sides) {
      seam([[0, 0.47], [s * 0.28, 0.59], [s * 0.535, 0.745]], trim, 0.075);
      seam([[0, 0.58], [s * 0.28, 0.7], [s * 0.51, 0.85]], ivory, 0.021);
      seam([[s * 0.22, 0.165], [s * 0.41, 0.36]], ink, 0.026);
      snap(s * 0.41, 0.36, metal);
    }
    seam([[0, 0.07], [0, 0.45], [0, 0.89]], ink, 0.035, 0.082);
    seam([[0, 0.07], [0, 0.45], [0, 0.89]], metal, 0.01, 0.116);
    const zip = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.011, 8, 20), metal);
    zip.position.set(0, 0.78, 0.585);
    group.add(zip);
  }
}

export function footwear(foot: THREE.Group, style: string, upper: Material, sole: Material,
  trim: Material, white: Material, dark: Material, drop: number) {
  const boots = style === 'boots', high = style === 'high', sport = style === 'runner';
  const leather = new THREE.MeshStandardMaterial({ color: 0x713e22, roughness: 0.66 });
  const material = boots ? leather : high ? trim : sport ? dark : upper;
  function block(w: number, h: number, d: number, y: number, z: number, mat: Material, r: number) {
    const part = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
    part.position.set(0, y, z);
    foot.add(part);
    return part;
  }
  block(0.312, 0.069, 0.51, -drop + 0.0345, 0.088, boots ? dark : sole, 0.031);
  block(0.31, 0.036, 0.505, -drop + 0.076, 0.088, boots ? leather : sport ? trim : white, 0.018);
  block(0.294, 0.162, 0.463, -0.038, 0.084, material, 0.08);
  if (boots || high) {
    block(0.344, 0.196, 0.32, 0.065, 0, material, 0.06);
    block(0.352, 0.066, 0.329, 0.154, 0, boots ? dark : white, 0.029);
  }
  block(0.168, 0.082, 0.19, 0.02, 0.166, material, 0.033).rotation.x = 0.64;
  if (high) block(0.297, 0.114, 0.154, -0.033, 0.247, white, 0.052);
  for (let i = 0; i < 3; i++) {
    const y = 0.026 + 0.027 * i;
    const z = 0.222 - 0.026 * i;
    cord(foot, [v(-0.08, y, z), v(0, y + 0.017, z + 0.016), v(0.08, y, z)], 0.012, boots ? dark : sport || high ? white : trim);
  }
}
