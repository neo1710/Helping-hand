import * as THREE from 'three';
import type { SportTheme } from '@/lib/roadmapThemes';
import { createSignTexture } from './JourneyTextures';

export const RADIUS = 11;
export const BEND_Z = 10;
export const LANE = 1.8;
export const FINISH_Z = 2;
export const GOAL_Z = -24;
const TAU = Math.PI * 2;

// The texture and the route share world coordinates. Canvas down points along +Z.
function groundTexture(football: boolean, anisotropy: number) {
  const canvas = document.createElement('canvas');
  const scale = 44;
  canvas.width = 44 * scale;
  canvas.height = 66 * scale;
  const c = canvas.getContext('2d')!;
  c.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
  for (let i = -11; i < 11; i++) {
    c.fillStyle = i % 2 ? '#168650' : '#23985a';
    c.fillRect(-22, i * 3, 44, 3);
  }
  c.strokeStyle = '#f5fff7';
  c.lineWidth = 0.115;
  if (football) {
    c.strokeRect(-16, GOAL_Z, 32, 48);
    c.beginPath();
    c.arc(0, 0, 4.6, 0, TAU);
    c.moveTo(-16, 0);
    c.lineTo(16, 0);
    c.stroke();
    for (const side of [-1, 1]) {
      c.save();
      c.scale(1, side);
      c.strokeRect(-9, GOAL_Z, 18, 8);
      c.strokeRect(-5.5, GOAL_Z, 11, 3.2);
      c.beginPath();
      c.arc(0, -18.5, 3.6, 0.77, Math.PI - 0.77);
      c.stroke();
      c.fillStyle = '#fff';
      for (const z of [-18.5, 0]) {
        c.beginPath();
        c.arc(0, z, 0.16, 0, TAU);
        c.fill();
      }
      c.restore();
    }
  } else {
    const inner = RADIUS - 2.5 * LANE;
    const oval = (r: number) => {
      c.beginPath();
      c.arc(0, -BEND_Z, r, Math.PI, TAU);
      c.arc(0, BEND_Z, r, 0, Math.PI);
      c.closePath();
    };
    oval(inner + 5 * LANE + 0.6);
    c.fillStyle = '#792840';
    c.fill();
    for (let i = 5; i >= 0; i--) {
      oval(inner + i * LANE);
      c.fillStyle = i === 0 ? '#15855b' : i === 3 ? '#ee5534' : i % 2 ? '#bb3431' : '#ce4133';
      c.fill();
      c.stroke();
    }
    c.fillStyle = '#fffaf2';
    c.textAlign = 'center';
    c.font = 'italic 900 66px Arial';
    for (let i = 0; i < 5; i++) {
      c.save();
      c.translate(inner + (i + 0.5) * LANE, -FINISH_Z - 0.85);
      c.scale(0.02, 0.025);
      c.fillText(String(i + 1), 0, 0);
      c.restore();
      for (const x of [-1, 1]) {
        for (const z of [-9, -6, 6, 9]) {
          c.fillRect(x * (inner + i * LANE), z, x * 0.35, 0.09);
        }
      }
    }
    c.fillRect(inner, -FINISH_Z, 5 * LANE, 0.13);
    for (let i = 0; i < 36; i++) {
      for (let j = 0; j < 3; j++) {
        c.fillStyle = (i + j) % 2 ? '#172036' : '#fff';
        c.fillRect(inner + i * 0.25, FINISH_Z - 0.5 + j * 0.25, 0.251, 0.251);
      }
    }
    c.fillStyle = 'rgba(255,255,255,.72)';
    c.save();
    c.rotate(-Math.PI / 2);
    c.scale(0.05, 0.05);
    c.font = 'italic 900 75px Arial';
    c.fillText('ATHLETICS', 0, 24);
    c.restore();
  }

  // Fine grain keeps the turf and rubber readable in the low follow camera.
  const pixels = c.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const grain = (Math.random() - 0.5) * 32;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += grain;
  }
  c.putImageData(pixels, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(8, anisotropy);
  return map;
}

export function buildStadium(theme: SportTheme, anisotropy: number) {
  const football = theme === 'football';
  const group = new THREE.Group();
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(44, 66),
    new THREE.MeshStandardMaterial({ map: groundTexture(football, anisotropy), roughness: 1 }));
  surface.rotation.x = -Math.PI / 2;
  surface.receiveShadow = true;
  group.add(surface);

  const navy = new THREE.MeshStandardMaterial({ color: 0x13233c });
  const steel = new THREE.MeshStandardMaterial({ color: 0x536787 });
  const white = new THREE.MeshBasicMaterial({ color: 0xfff8e1 });
  const stripe = new THREE.MeshBasicMaterial({ color: football ? 0x21d4fc : 0xff7633 });
  const unit = new THREE.BoxGeometry();
  function box(parent: THREE.Group, material: THREE.Material, x: number, y: number, z: number,
    w: number, h: number, d: number) {
    const mesh = new THREE.Mesh(unit, material);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  const colors = football
    ? [0x2563eb, 0x07a7df, 0xf8fafc, 0x193468, 0xf53545]
    : [0xff6245, 0x6633ba, 0xffcc34, 0xededff, 0x3a1c68];
  const board = createSignTexture(football ? 'MATCH DAY' : 'FINAL LAP', football ? 'STADIUM  /  01' : 'STADIUM  /  02',
    { border: football ? '#22d3ee' : '#ff8d55' });
  const boardMat = new THREE.MeshBasicMaterial({ map: board, alphaTest: 0.5 });
  const lights = new THREE.Group();
  group.add(lights);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const corner = new THREE.Group();
      corner.position.set(21 * x, 0, 31 * z);
      corner.rotation.y = Math.atan2(-x, -z);
      box(corner, navy, 0, 4, -3.3, 10, 8.4, 0.35);
      for (const y of [2.8, 4, 5.2]) {
        box(corner, stripe, 0, y, -3.05, 2.4, 0.3, 0.2).rotation.z = -0.42;
      }
      group.add(corner);
    }
  }

  for (let side = 0; side < 4; side++) {
    const stand = new THREE.Group();
    const end = side % 2 === 0;
    const span = end ? 42 : 62;
    stand.rotation.y = side * Math.PI / 2;
    stand.translateZ(end ? -31 : -21);
    group.add(stand);
    box(stand, navy, 0, 0.55, 0, span, 1.15, 0.5);
    box(stand, stripe, 0, 1.12, 0, span, 0.1, 0.55);
    box(stand, steel, 0, 4, -6, span, 8.5, 0.5);
    box(stand, navy, 0, 8.3, -3.4, span, 0.35, 6.4);
    box(stand, stripe, 0, 8.25, -0.15, span, 0.14, 0.15);
    for (let tier = 0; tier < 2; tier++) {
      const seats = box(stand, navy, 0, 2.15 + tier * 3, -1.65 - tier * 2.7, span, 0.45, 3.9);
      seats.rotation.x = 0.78;
      box(stand, steel, 0, 1 + tier * 3, -0.25 - tier * 2.7, span, 0.5, 0.5);
    }

    // Crowd bodies and heads share two draws per stand.
    const count = Math.floor(span / 0.53) * 10;
    const fans = new THREE.InstancedMesh(unit, new THREE.MeshLambertMaterial(), count);
    const heads = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.135),
      new THREE.MeshLambertMaterial({ color: 0x8f6057 }), count);
    const m = new THREE.Matrix4();
    let n = 0;
    for (let row = 0; row < 10; row++) {
      for (let i = 0; i < Math.floor(span / 0.53); i++) {
        if (i % 16 < 2 || Math.random() < 0.08) continue;
        const x = -span / 2 + (i + 0.5) * 0.53;
        const y = 1.58 + row * 0.54 + (row >= 5 ? 0.32 : 0) + Math.random() * 0.15;
        const z = -0.54 - row * 0.54;
        fans.setMatrixAt(n, m.makeScale(0.39, 0.5, 0.32).setPosition(x, y, z));
        fans.setColorAt(n, new THREE.Color(colors[Math.floor(Math.random() * colors.length)]));
        heads.setMatrixAt(n++, m.makeTranslation(x, y + 0.34, z));
      }
    }
    fans.count = heads.count = n;
    stand.add(fans, heads);
    if (end) {
      box(stand, navy, 0, 9.2, -0.1, 11.6, 4, 0.4);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 3.7), boardMat);
      screen.position.set(0, 9.2, 0.12);
      stand.add(screen);
    }
    const tower = new THREE.Group();
    tower.rotation.y = stand.rotation.y;
    tower.translateZ(end ? -30 : -20);
    tower.translateX(span * 0.35);
    tower.rotateY(-0.5);
    lights.add(tower);
    box(tower, steel, 0, 10, 0, 0.3, 9, 0.3);
    box(tower, navy, 0, 14, 0, 5.3, 2.5, 0.35);
    for (let i = -1; i <= 1; i++) box(tower, white, 0, 14 + i * 0.72, 0.2, 4.9, 0.56, 0.1);
  }
  if (football) {
    for (const side of [-1, 1]) {
      for (const z of [GOAL_Z, -GOAL_Z]) {
        box(group, white, side * 16, 0.95, z, 0.054, 1.9, 0.054);
        box(group, stripe, side * 16 + 0.35, 1.65, z, 0.7, 0.48, 0.05);
      }
    }
    // Open-front goal with a recessed cord net.
    const points: THREE.Vector3[] = [];
    for (let i = -16; i <= 16; i++) {
      const x = i * 0.25;
      points.push(new THREE.Vector3(x, 0, -26), new THREE.Vector3(x, 3, -26),
        new THREE.Vector3(x, 3, -26), new THREE.Vector3(x, 3, GOAL_Z));
    }
    for (let i = 0; i <= 12; i++) {
      const y = i * 0.25;
      points.push(new THREE.Vector3(-4, y, -26), new THREE.Vector3(4, y, -26));
      for (const x of [-4, 4]) points.push(new THREE.Vector3(x, y, -26), new THREE.Vector3(x, y, GOAL_Z));
    }
    for (let i = 0; i <= 8; i++) {
      const z = GOAL_Z - i * 0.25;
      points.push(new THREE.Vector3(-4, 3, z), new THREE.Vector3(4, 3, z));
      for (const x of [-4, 4]) points.push(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, 3, z));
    }
    group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.68 })));
    for (const x of [-4, 4]) box(group, white, x, 1.5, GOAL_Z, 0.15, 3, 0.15);
    box(group, white, 0, 3, GOAL_Z, 8.15, 0.16, 0.16);
  } else {
    for (const x of [RADIUS - 4.8, RADIUS + 4.8]) {
      box(group, white, x, 1.45, FINISH_Z, 0.12, 2.9, 0.12);
      box(group, stripe, x, 2.4, FINISH_Z, 0.16, 1.1, 0.16);
    }
  }
  return { group, lights };
}
