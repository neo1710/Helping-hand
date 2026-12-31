import * as THREE from 'three';
import type { RoadmapConfig, SportTheme } from '@/lib/roadmapThemes';
import { disposeObject } from './Avatar3DModel';
import { createMilestoneBadgeTexture } from './JourneyTextures';
import { BEND_Z, buildStadium, FINISH_Z, GOAL_Z, LANE, RADIUS } from './JourneyStadium';

const SHOT = 0.91;
// The last part of the animation belongs to the kick, only after the target is met.
export function courseFraction(theme: RoadmapConfig['theme'], progress: number) {
  return theme === 'football' && progress < 1 ? progress * SHOT : progress;
}
const ARC = Math.PI * RADIUS;
const LENGTH = 4 * BEND_Z + 2 * ARC - 2 * FINISH_Z;
const clamp = THREE.MathUtils.clamp;

// Advance by arc length on straights and bends. Lane offsets stay normal to the route.
function lap(f: number, lane: number, out: THREE.Vector3) {
  const r = RADIUS + lane * LANE;
  let d = f * LENGTH - (BEND_Z - FINISH_Z);
  if (d <= 0) return out.set(r, 0, -BEND_Z - d);
  if (d < ARC) return out.set(r * Math.cos(d / RADIUS), 0, -BEND_Z - r * Math.sin(d / RADIUS));
  d -= ARC;
  if (d <= 2 * BEND_Z) return out.set(-r, 0, d - BEND_Z);
  d -= 2 * BEND_Z;
  if (d < ARC) return out.set(-r * Math.cos(d / RADIUS), 0, BEND_Z + r * Math.sin(d / RADIUS));
  return out.set(r, 0, BEND_Z - (d - ARC));
}

function dribble(f: number, out: THREE.Vector3) {
  const u = Math.min(f / SHOT, 1);
  const wave = Math.sin(4 * Math.PI * u);
  return out.set(2.55 * wave * (1 - THREE.MathUtils.smoothstep(u, 0.87, 1)), 0, 17 - 35 * u);
}

// Lightweight articulated opponents keep the full Avatar Studio rig for the user's player.
function athlete(color: number, i: number) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.97;
  root.add(body);
  const skin = new THREE.MeshStandardMaterial({ color: [0xc67c51, 0x79402e, 0xf2b788][i % 3] });
  const shirt = new THREE.MeshStandardMaterial({ color });
  const shorts = new THREE.MeshStandardMaterial({ color: 0x101b36 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xfffaf0 });
  const sphere = new THREE.SphereGeometry(1, 12, 10);
  const tube = new THREE.CapsuleGeometry(1, 1, 4, 10);
  const part = (parent: THREE.Group, mat: THREE.Material, x: number, y: number, z: number,
    w: number, h: number, d: number, round = false) => {
    const mesh = new THREE.Mesh(round ? sphere : tube, mat);
    mesh.scale.set(w, round ? h : h / 1.5, d);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
  };
  part(body, shirt, 0, 0.39, 0, 0.34, 0.47, 0.23);
  part(body, trim, 0, 0.49, 0, 0.35, 0.064, 0.243);
  part(body, shorts, 0, 0.03, 0, 0.31, 0.17, 0.22);
  part(body, skin, 0, 1.02, 0, 0.295, 0.33, 0.28, true);
  part(body, shorts, 0, 1.2, -0.04, 0.314, 0.21, 0.29, true);
  const limbs = [-1, 1].map((s) => {
    part(body, shorts, s * 0.1, 1.02, 0.26, 0.027, 0.043, 0.024, true);
    const arm = new THREE.Group();
    arm.position.set(s * 0.34, 0.65, 0);
    body.add(arm);
    part(arm, shirt, 0, -0.12, 0, 0.123, 0.2, 0.135);
    part(arm, skin, 0, -0.36, 0, 0.098, 0.17, 0.1);
    part(arm, skin, 0, -0.52, 0.12, 0.096, 0.1, 0.22);
    const leg = new THREE.Group();
    leg.position.x = s * 0.155;
    body.add(leg);
    part(leg, shorts, 0, -0.14, 0, 0.148, 0.24, 0.155);
    const knee = new THREE.Group();
    knee.position.y = -0.4;
    leg.add(knee);
    part(knee, skin, 0, 0, 0, 0.112, 0.15, 0.12);
    part(knee, trim, 0, -0.255, 0, 0.11, 0.22, 0.1);
    part(knee, shorts, 0, -0.455, 0.065, 0.12, 0.107, 0.205);
    return { arm, leg, knee, s };
  });
  const pose = (stride: number, reach: number, running: boolean) => {
    body.position.y = 0.97 + 0.06 * Math.abs(stride) - 0.075 * reach;
    body.rotation.x = 0.1 + reach * 0.13;
    for (const { arm, leg, knee, s } of limbs) {
      arm.rotation.set(s * stride * 0.85 - 0.32, 0, s * (0.27 + reach * 1.06));
      leg.rotation.set(-s * stride * 0.72 - reach * 0.18, 0, s * (running ? 0.04 : 0.24 + reach * 0.19));
      knee.rotation.x = 0.09 + reach * 0.32 + Math.max(0, -s * stride) * 0.72;
    }
  };
  return { root, pose };
}

function soccerBall() {
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.285, 32, 20),
    new THREE.MeshStandardMaterial({ color: 0xffffff }));
  ball.castShadow = true;
  const patch = new THREE.CircleGeometry(0.105, 5);
  const mat = new THREE.MeshStandardMaterial({ color: 0x111827 });
  const phi = (1 + Math.sqrt(5)) / 2;
  // Twelve pentagons, one at each vertex of an icosahedron.
  for (const a of [-1, 1]) {
    for (const b of [-phi, phi]) {
      for (const axis of [[0, a, b], [a, b, 0], [b, 0, a]]) {
        const panel = new THREE.Mesh(patch, mat);
        panel.position.fromArray(axis).setLength(0.287);
        panel.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), panel.position.clone().normalize());
        ball.add(panel);
      }
    }
  }
  return ball;
}

function footballPlay(group: THREE.Group) {
  const defenders = Array.from({ length: 4 }, (_, i) => athlete(0xe51c37, i));
  const keeper = athlete(0xffae00, 1);
  const ball = soccerBall();
  group.add(...defenders.map(d => d.root), keeper.root, ball);
  const toe = new THREE.Vector3();
  return (f: number, time: number, p: THREE.Vector3) => {
    defenders.forEach(({ root, pose }, i) => {
      const side = i % 2 ? -1 : 1;
      const z = 17 - 35 * (i + 0.5) / 4;
      const gap = p.z - z;
      const reach = Math.exp(-((gap / 2.7) ** 2));
      const passed = THREE.MathUtils.smoothstep(-gap, 0.3, 3);
      root.position.set(side * (0.18 + 0.75 * reach + passed * 3.3 + 0.17 * Math.sin(time * 2 + i)), 0, z);
      root.rotation.y = Math.atan2(p.x - root.position.x, gap);
      pose(Math.sin(time * 6 + i) * 0.25 * reach, reach * 0.75, false);
    });
    const shot = clamp((f - SHOT) / (1 - SHOT), 0, 1);
    const dive = THREE.MathUtils.smoothstep(shot, 0.1, 0.85);
    keeper.root.position.set(p.x * 0.22 - dive * 1.1, Math.sin(dive * Math.PI) * 0.68 + dive * 0.32, GOAL_Z + 0.7);
    keeper.root.rotation.z = dive * 1.54;
    keeper.pose(0, 0.55 + dive * 0.45, false);

    const beat = Math.sin(f * 24 * Math.PI);
    dribble(Math.min(SHOT, f + 0.023 + 0.006 * beat), toe);
    const flight = Math.min(1, shot / 0.76);
    const settle = (shot - flight * 0.76) / 0.24;
    ball.position.set(
      THREE.MathUtils.lerp(toe.x + 0.32 * beat, 3.1, flight),
      0.29 + (1 - flight) * 0.09 * beat ** 2 + 1.05 * Math.sin(Math.PI * flight) + 1.25 * (flight - settle ** 2),
      THREE.MathUtils.lerp(Math.min(toe.z, p.z - 0.61), GOAL_Z - 1.66, flight) + settle * 0.55,
    );
    ball.rotation.set(-f * 157, 0, p.x * -3.5);
  };
}

function trackRace(group: THREE.Group) {
  const lanes = [-2, -1, 1, 2];
  const runners = [0x7c3aed, 0x159aff, 0xffb400, 0x0fcb89].map(athlete);
  const ribbon = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.16, 0.018),
    new THREE.MeshBasicMaterial({ color: 0xffdd39 }));
  ribbon.position.set(RADIUS, 1.05, FINISH_Z);
  group.add(ribbon, ...runners.map(r => r.root));
  const ahead = new THREE.Vector3();
  return (f: number, _time: number, _p: THREE.Vector3, speed: number) => {
    ribbon.visible = f < 1;
    runners.forEach(({ root, pose }, i) => {
      const lead = Math.sin(f * 5 + i * 1.7) * 0.035 * Math.sin(Math.PI * f);
      const u = f + lead - (0.014 + i * 0.009) * f ** 3;
      lap(u, lanes[i], root.position);
      lap(u + 0.001, lanes[i], ahead).sub(root.position);
      root.rotation.y = Math.atan2(ahead.x, ahead.z);
      pose(Math.sin(u * LENGTH * 1.74 + i) * speed, 0, true);
    });
  };
}

export function buildSportsCourse(theme: SportTheme, anisotropy: number, count: number,
  target: number, unit: string, accent: string) {
  const football = theme === 'football';
  const { group, lights } = buildStadium(theme, anisotropy);
  const play = football ? footballPlay(group) : trackRace(group);
  const sample = (f: number, out: THREE.Vector3) => football ? dribble(f, out) : lap(f, 0, out);
  const ahead = new THREE.Vector3();
  const behind = new THREE.Vector3();
  const heading = (f: number) => {
    sample(Math.min(1, f + 0.008), ahead).sub(sample(Math.max(0, f - 0.008), behind));
    return ahead.lengthSq() < 1e-8 ? Math.PI : Math.atan2(ahead.x, ahead.z);
  };
  // Flat arrows trace the actual dribble path or the runner's lane, even in overview.
  const arrow = new THREE.Shape();
  arrow.moveTo(-0.31, -0.19);
  arrow.lineTo(0, 0.1);
  arrow.lineTo(0.31, -0.19);
  arrow.lineTo(0.31, -0.02);
  arrow.lineTo(0, 0.27);
  arrow.lineTo(-0.31, -0.02);
  arrow.closePath();
  const marks = football ? 24 : 54;
  const arrows = new THREE.InstancedMesh(new THREE.ShapeGeometry(arrow).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0.76 }), marks);
  const m = new THREE.Matrix4();
  for (let i = 0; i < marks; i++) {
    const f = courseFraction(theme, (i + 0.5) / marks);
    m.makeRotationY(heading(f));
    sample(f, ahead).y = 0.016;
    arrows.setMatrixAt(i, m.setPosition(ahead));
  }
  group.add(arrows);
  const checkpoints = Array.from({ length: count }, (_, i) => {
    const f = (i + 1) / count;
    const value = Math.round(target * f * 10) / 10;
    const meshGroup = new THREE.Group();
    const position = meshGroup.position;
    if (football) position.set(5.3, 0, 17 - 35 * f);
    else lap(f, -3, position);
    const material = new THREE.SpriteMaterial({ transparent: true, depthWrite: false });
    const badge = new THREE.Sprite(material);
    badge.scale.set(2.7, 1.01, 1);
    badge.position.y = 1.5;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.055, 1.36, 8),
      new THREE.MeshBasicMaterial({ color: 0xffcf57 }));
    pole.position.y = 0.68;
    meshGroup.add(pole, badge);
    group.add(meshGroup);
    return { index: i + 1, position, meshGroup, value, f, badge, pole, reached: false };
  });
  let lastAccent = accent;
  let lastMark = -1;
  const update = (f: number, earned: number, time: number, p: THREE.Vector3, speed: number,
    cfg: RoadmapConfig, color: string) => {
    play(f, time, p, speed);
    lights.visible = cfg.showPylons;
    arrows.visible = cfg.showChevrons;
    const active = Math.round(earned * marks);
    if (active !== lastMark || color !== lastAccent) {
      const done = new THREE.Color(color);
      const pending = new THREE.Color(0xfff7db);
      for (let i = 0; i < marks; i++) arrows.setColorAt(i, i < active ? done : pending);
      arrows.instanceColor!.needsUpdate = true;
      lastMark = active;
    }
    for (const cp of checkpoints) {
      const reached = earned >= cp.f;
      const mat = cp.badge.material;
      if (!mat.map || reached !== cp.reached || lastAccent !== color) {
        cp.reached = reached;
        mat.map?.dispose();
        mat.map = createMilestoneBadgeTexture(`${cp.value} ${unit}`, reached, color);
        mat.needsUpdate = true;
        cp.pole.material.color.set(reached ? color : '#ffcf57');
      }
      cp.badge.position.y = 1.5 + Math.sin(time * 2 + cp.index) * 0.055;
    }
    lastAccent = color;
  };
  return { theme, group, sample, heading, checkpoints, update, duration: football ? 8 : 15,
    kick: (f: number) => {
      if (!football) return 0;
      const t = f - SHOT;
      return Math.exp(-(((t - 0.008) / 0.019) ** 2)) - 0.65 * Math.exp(-(((t + 0.023) / 0.012) ** 2));
    },
    isShooting: (f: number) => football && f >= SHOT,
    goalPosition: sample(1, new THREE.Vector3()), dispose: () => disposeObject(group) };
}
