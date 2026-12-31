import * as THREE from 'three';
import { duration } from '../lib/avatarConfig';
import type { AvatarParts, AvatarAnimateOptions } from './Avatar3DModel';
import { PEDESTAL_TOP_Y, BASE_SHOE_SOLE_DROP } from './AvatarAnatomy';
import type { HandPose } from './AvatarHands';
import { animateExpression } from './AvatarFace';

const { sin, cos, PI } = Math;
const ease = THREE.MathUtils.smoothstep;
const damp = (a: number, b: number, k: number, dt: number) =>
  THREE.MathUtils.lerp(a, b, 1 - Math.exp(-k * dt));
const rotation = (x = 0, y = 0, z = 0) =>
  new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'ZXY'));
const down = new THREE.Vector3(0, -1, 0);
const vector = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export class Playback {
  pose = 'Idle';
  time = 0;
  play(pose: string) {
    this.pose = pose;
    this.time = 0;
  }
  step(dt: number, loop: boolean) {
    this.time += dt;
    const length = duration(this.pose);
    if (this.time >= length && this.pose !== 'Idle') {
      if (loop) this.time %= length;
      else this.play('Idle');
    }
    return this.time / duration(this.pose);
  }
}

// Two-link solve in spine space. Project the elbow pole onto the plane
// perpendicular to the shoulder-to-wrist line and limit extension.
function reach(
  arm: THREE.Group,
  forearm: THREE.Group,
  goal: THREE.Vector3,
  pole: THREE.Vector3,
  palm: THREE.Quaternion,
) {
  const a = -forearm.position.y,
    b = -arm.userData.wrist.position.y;
  const direction = goal.sub(arm.position);
  const d = THREE.MathUtils.clamp(direction.length(), 0.3 * (a + b), a + b - 0.005);
  direction.normalize();
  const x = (a * a + d * d - b * b) / (2 * d);
  const elbow = pole
    .addScaledVector(direction, -pole.dot(direction))
    .normalize()
    .multiplyScalar(Math.sqrt(Math.max(0, a * a - x * x)))
    .addScaledVector(direction, x);
  const upper = new THREE.Quaternion().setFromUnitVectors(down, elbow.clone().normalize());
  const lower = new THREE.Quaternion().setFromUnitVectors(
    down,
    direction.multiplyScalar(d).sub(elbow).normalize(),
  );
  return [upper, upper.clone().invert().multiply(lower), lower.clone().invert().multiply(palm)];
}

function poseArm(
  arm: THREE.Group,
  fore: THREE.Group,
  s: number,
  pose: string,
  p: number,
  t: number,
  blend: number,
  weight: number,
  step: number,
  moving: number,
) {
  const wrist = arm.userData.wrist as THREE.Group;
  const spread = arm.userData.restSpread;
  const armRest = rotation(0.05 + sin(t * 1.1) * 0.021 * s + step * s * 0.69, 0, s * spread);
  const foreRest = rotation(-0.2 - 0.6 * moving);
  const handRest = rotation(0, (-s * PI) / 2);
  let upper = armRest.clone(),
    lower = foreRest.clone(),
    palm = handRest.clone();
  let grip: HandPose = 'relaxed';
  const greeting = pose === 'Wave' || pose === 'Peace';
  const cheer = pose === 'Celebrate' || pose === 'Jump' || pose === 'Achievement';
  if ((greeting && s === 1) || pose === 'Palms' || (s === 1 ? pose === 'Left palm' : pose === 'Right palm')) {
    const beat =
      pose === 'Wave'
        ? sin(ease(p, 0.2, 0.79) * PI * 5) * ease(p, 0.17, 0.26) * (1 - ease(p, 0.73, 0.82))
        : 0;
    upper = rotation(-0.49, 0, s * 1.43);
    lower = rotation(0, 0, s * (1.67 + 0.068 * beat));
    // Resolve the palm in spine space after the forearm bend.
    palm = upper
      .clone()
      .multiply(lower)
      .invert()
      .multiply(rotation(0.056, 0, s * (PI + 0.37 * beat)));
    grip = pose === 'Peace' ? 'victory' : 'open';
  } else if (pose === 'A-pose') {
    upper = rotation(0, 0, s * 0.91);
    lower = rotation();
    palm = rotation();
    grip = 'open';
  } else if (pose === 'Clap' || pose === 'Heart' || (pose === 'Thinking' && s === 1)) {
    const clap = pose === 'Clap',
      think = pose === 'Thinking';
    const gap = 0.034 + 0.215 * (0.5 + 0.5 * cos(p * PI * 9));
    const y = arm.position.y;
    const goal = clap
      ? vector(s * gap, y - 0.062, 0.61)
      : think
        ? vector(0.1, y + 0.213, 0.36)
        : vector(s * 0.161, y - 0.134, 0.481);
    const target = clap
      ? rotation(-0.36, (s * PI) / 2, s * PI)
      : think
        ? rotation(-0.28, -1.14, PI)
        : rotation(0.08, 0, s * 3.76);
    [upper, lower, palm] = reach(arm, fore, goal, vector(s * 0.55, -1, 0), target);
    grip = clap ? 'open' : think ? 'point' : 'heart';
  } else if (pose === 'Thumbs up' && s === 1) {
    upper = rotation(-0.42, 0, 0.22);
    lower = rotation(-1.44, 0, -0.22);
    palm = rotation(0, -PI / 2, 0.03);
    grip = 'thumb';
  } else if (pose === 'Point' && s === 1) {
    upper = rotation(-1.24, 0, 0.35);
    lower = rotation(-0.39);
    grip = 'point';
  } else if (pose === 'Confident' || pose === 'Determined') {
    const hip = pose === 'Confident';
    [upper, lower, palm] = reach(
      arm,
      fore,
      vector(s * (hip ? 0.37 : 0.32), hip ? 0.064 : 0.39, hip ? 0.14 : 0.47),
      vector(s, -0.4, -0.4),
      rotation(hip ? 0 : -1.85, -s * 1.3),
    );
    grip = hip ? 'relaxed' : 'fist';
  } else if (cheer || pose === 'Victory' || (pose === 'Fist pump' && s === 1)) {
    const pump = pose === 'Fist pump' ? 0.5 + 0.5 * cos(p * PI * 6) : 0;
    const high = pose !== 'Victory' || s === 1;
    upper = rotation(-0.31, 0, s * (high ? 2.32 - pump * 1.23 : 0.52));
    lower = rotation(-0.34, 0, s * (high ? 0.39 + pump * 0.93 : 0.19));
    palm = rotation();
    grip = pose === 'Jump' ? 'open' : pose === 'Victory' && high ? 'victory' : 'fist';
  } else if (pose === 'Dance') {
    const beat = sin(t * 5.89) * s;
    upper = rotation(-0.4, 0, s * (1.34 + 0.69 * beat));
    lower = rotation(-0.72, 0, s * (0.74 - 0.32 * beat));
    palm = rotation(-0.22, 0, s * 0.18);
    grip = 'open';
  } else if (pose === 'Sit') {
    upper = rotation(-0.12, 0, s * 0.09);
    lower = rotation(-1.27, 0, -s * 0.34);
    palm = rotation(0, -s * 2.82);
  } else if (pose === 'Bow') {
    upper = rotation(-0.68, 0, s * spread);
    lower = rotation(-0.04);
  }
  arm.quaternion.slerp(armRest.slerp(upper, weight), blend);
  fore.quaternion.slerp(foreRest.slerp(lower, weight), blend);
  wrist.quaternion.slerp(handRest.slerp(palm, weight), blend);
  arm.userData.deform();
  wrist.userData.pose(weight > 0.48 ? grip : 'relaxed', blend);
}

export function animateAvatarParts(
  parts: AvatarParts,
  t: number,
  delta: number,
  opts: AvatarAnimateOptions = {},
) {
  const { celebrating = false, celebrateProgress, travelSpeed = 0, expression = 'happy' } = opts;
  const pose = celebrating
    ? 'Achievement'
    : opts.waving
      ? 'Wave'
      : opts.dancing
        ? 'Dance'
        : opts.pose || 'Idle';
  const p =
    celebrateProgress ??
    opts.progress ??
    (opts.waveTime !== undefined ? opts.waveTime / 2.8 : (t % duration(pose)) / duration(pose));
  const still = !!opts.still;
  const dt = still ? 1 : Math.min(0.1, delta);
  const blend = still ? 1 : 1 - Math.exp(-16 * dt);
  const moving = pose === 'Walk' ? 0.48 : pose === 'Run' ? 1 : Math.min(travelSpeed, 1);
  const weight = opts.hold || moving || pose === 'Idle' ? 1 : ease(p, 0, 0.215) * (1 - ease(p, 0.78, 1));
  const dancing = pose === 'Dance';
  const jumping = pose === 'Jump' || pose === 'Achievement';
  const happy = jumping || pose === 'Celebrate' || dancing;
  const face =
    weight < 0.45
      ? expression
      : pose === 'Sad'
        ? 'sad'
        : pose === 'Thinking'
          ? 'thinking'
          : pose === 'Wave' || pose === 'Heart'
            ? 'happy'
            : happy
              ? 'laughing'
              : pose === 'Confident'
                ? 'confident'
                : expression;
  animateExpression(parts.expression, face, blend);
  const { gaze, closure } = parts.eyeMat.uniforms;
  const relaxed =
    face === 'chill'
      ? 0.27
      : face === 'laughing'
        ? 0.43
        : face === 'happy'
          ? 0.105
          : face === 'determined'
            ? 0.19
            : 0;
  closure.value = THREE.MathUtils.lerp(closure.value, relaxed, blend);
  closure.value = Math.max(closure.value, opts.blinkAmount ?? (opts.blinkOpen === false ? 1 : 0));
  gaze.value.lerp(
    new THREE.Vector2(
      (opts.lookX || 0) * 0.026 + sin(t * 0.73) * sin(t * 1.91) * 0.009,
      (opts.lookY || 0) * 0.02 + sin(t * 0.59) * 0.005,
    ),
    blend,
  );

  const beat = sin(t * 5.89) * weight,
    breath = sin(t * 2.07);
  const bow = pose === 'Bow' ? weight : 0,
    sad = pose === 'Sad' ? weight : 0;
  const wave = pose === 'Wave' ? weight : 0;
  const tilt = (dancing ? beat * 0.14 : wave * 0.052) + 0.012 * sin(t * 1.17);
  const pitch = bow * 0.68 + sad * 0.17 - 0.014 * breath;
  const headRoll = wave * 0.135 + (pose === 'Thinking' ? -0.16 * weight : 0) - tilt * 0.45;
  const headPitch = 0.069 + bow * 0.2 + sad * 0.34 - (happy ? 0.042 * weight : 0) + 0.017 * sin(t * 1.2);
  const headYaw = (opts.lookX || 0) * 0.105 + (dancing ? 0.19 * beat : 0);
  const bodyRotZ = tilt;
  parts.stridePhase += delta * (3.45 + moving * 5.66);
  const step = sin(parts.stridePhase) * moving;
  const moveBoost = moving;
  const { hipGroup: hip, bodyGroup: body, headGroup: head } = parts;
  body.quaternion.slerp(
    rotation(pitch, step * 0.24 + (dancing ? beat * 0.25 : 0.018 * sin(t * 0.84)), tilt),
    blend,
  );
  head.quaternion.slerp(rotation(headPitch, headYaw, headRoll), blend);
  // Neck rotation is about the atlas, below the skull center.
  const neckLength = head.scale.y * 0.72;
  const neckBase = parts.bodyGroup.userData.headY;
  head.position.set(0, neckLength, 0).applyQuaternion(head.quaternion);
  head.position.y += neckBase - neckLength;
  const sit = pose === 'Sit' ? weight : 0;
  const air = jumping ? Math.max(0, 1 - ((p - 0.48) / 0.267) ** 2) : 0;
  const crouch = jumping
    ? 0.35 * (Math.exp(-(((p - 0.173) / 0.058) ** 2)) + Math.exp(-(((p - 0.78) / 0.055) ** 2)))
    : 0;
  const bend = 0.018 + crouch + air * 0.17 + (dancing ? 0.16 * (weight + beat) : 0);
  for (const side of [-1, 1]) {
    const [arm, fore, leg, knee, foot] =
      side < 0
        ? [parts.leftArm, parts.leftForearm, parts.leftLeg, parts.leftShin, parts.leftFoot]
        : [parts.rightArm, parts.rightForearm, parts.rightLeg, parts.rightShin, parts.rightFoot];
    poseArm(arm, fore, side, pose, p, t, blend, weight, step, moving);
    const elevation = 1 - Math.cos(arm.rotation.z);
    arm.position.y = arm.userData.restY + 0.024 * elevation + breath * 0.005;
    arm.position.z = 0.035 * Math.max(0, -Math.sin(arm.rotation.x));
    const lift = Math.max(0, cos(parts.stridePhase) * side) * moving;
    const kick = side > 0 ? opts.kick ?? 0 : 0;
    const thigh = -sit * 1.51 - bend - step * side * 0.63 - lift * 0.49 - kick * 1.04;
    const flex = 1.51 * sit + 2 * bend + lift * 1.09 + Math.max(0, -kick) * 0.94;
    leg.quaternion.slerp(rotation(thigh, 0, side * (0.023 + 0.095 * sit)), blend);
    knee.quaternion.slerp(rotation(flex), blend);
    for (const child of leg.children) child.userData.bend?.(knee.rotation.x);
    foot.quaternion
      .copy(leg.quaternion)
      .multiply(knee.quaternion)
      .invert()
      .multiply(rotation(0.29 * lift, 0.095 * side));
  }
  const handle = parts.topGroup.getObjectByName('handbag');
  if (handle) {
    const wrist = parts.leftArm.userData.wrist as THREE.Group;
    handle.position.set(0, -0.121, 0.026);
    parts.topGroup.worldToLocal(wrist.localToWorld(handle.position));
    handle.quaternion.copy(body.quaternion).invert();
  }
  const floorLocal = Math.min(
    lowestSole(hip, parts.leftLeg, parts.leftShin, parts.leftFoot),
    lowestSole(hip, parts.rightLeg, parts.rightShin, parts.rightFoot),
  );
  hip.userData.air = THREE.MathUtils.lerp(hip.userData.air || 0, air * 0.37, blend);
  hip.position.y = PEDESTAL_TOP_Y - floorLocal + hip.userData.air;
  const skirt = parts.pantsGroup.getObjectByName('skirt');
  if (skirt) {
    skirt.rotation.x = (parts.leftLeg.rotation.x + parts.rightLeg.rotation.x) * 0.5;
    skirt.scale.z = 1 + Math.abs(step) * 1.22 + 0.34 * bend;
  }
  const energy = celebrating ? 1 : dancing ? 0.82 : moveBoost;
  const lag = headYaw - parts.headGroup.rotation.y;
  const sway = Math.sin(t * 2.3) * 0.035 + Math.sin(t * 6.1) * energy * 0.14;
  for (const child of parts.hair.children) {
    if (child.name !== 'hairSwing') continue;
    child.rotation.z = damp(child.rotation.z, sway - headRoll * 0.66 - lag, 7, dt);
    child.rotation.x = damp(child.rotation.x, energy * 0.19 + breath * 0.03 - headPitch * 0.45, 8, dt);
  }
  for (const child of parts.accessory.children) {
    if (child.name === 'hoop') child.rotation.z = damp(child.rotation.z, sway - headRoll - bodyRotZ, 9, dt);
  }
  for (const child of parts.topGroup.children) {
    if (child.name !== 'drawstring') continue;
    child.rotation.z = damp(child.rotation.z, -0.65 * bodyRotZ + sway * 0.6, 8, dt);
    child.rotation.x = damp(child.rotation.x, -0.04 - Math.abs(sway) * 0.75, 8, dt);
  }
  const buddy = parts.backGear.getObjectByName('starBuddy');
  if (buddy) {
    buddy.position.y = 0.23 + Math.sin(t * 2.8) * 0.15;
    buddy.position.x = 1.61 + Math.cos(t * 1.65) * 0.084;
    buddy.rotation.z = 0.23 * Math.sin(t * 2.2) + (celebrateProgress || 0) * Math.PI * 2;
    buddy.rotation.y = -0.3 + 0.23 * Math.cos(t * 1.8);
  }

  // Let the hem follow the walking stride.
  const halo = parts.accessory.getObjectByName('floatingHalo');
  const haloInner = parts.accessory.getObjectByName('floatingHaloInner');
  if (halo) {
    const hy = Math.max(1.42, (parts.hair.userData.height || 1) + 0.2) + Math.sin(t * 3.0) * 0.05;
    halo.position.y = hy;
    halo.rotation.z = t * (0.6 + moveBoost * 1.4);
    if (haloInner) {
      haloInner.position.y = hy;
      haloInner.rotation.z = -t * (0.9 + moveBoost * 1.6);
    }
  }

  // Asymmetric wing flap (sharp fast power downstroke + graceful upstroke glide!)
  const wingLeft = parts.backGear.getObjectByName('wingLeft');
  const wingRight = parts.backGear.getObjectByName('wingRight');
  if (wingLeft && wingRight) {
    const flapSpeed = celebrating ? 10.5 : 3.2 + moveBoost * 5.2;
    const flapAmp = celebrating ? 0.36 : 0.14 + moveBoost * 0.18;
    const raw = (t * flapSpeed) % (Math.PI * 2);
    const wave = Math.sin(raw) + 0.25 * Math.sin(raw * 2); // asymmetric snap
    wingLeft.rotation.y = wave * flapAmp;
    wingRight.rotation.y = -wave * flapAmp;
  }

  // Cape billows back smoothly with velocity drag
  const cape = parts.backGear.getObjectByName('animatedCape');
  if (cape) {
    const capeTargetX =
      0.18 + moveBoost * 0.42 + Math.sin(t * (2.6 + moveBoost * 6.5)) * (0.065 + moveBoost * 0.09);
    cape.rotation.x = damp(cape.rotation.x, capeTargetX, 10, dt);
  }

  // Jetpack / thruster flames pulse crisply during travel or cheer
  parts.backGear.children.forEach((child) => {
    if (child.name === 'jetFlame') {
      const base = celebrating ? 1.55 : 0.8 + moveBoost * 0.92;
      child.scale.y = base + Math.sin(t * 28 + child.position.x * 5) * 0.32;
    }
  });

  // Back halo sun-ring rotation
  const backHaloWheel = parts.backGear.getObjectByName('backHaloWheel');
  if (backHaloWheel) {
    backHaloWheel.rotation.z = t * (0.48 + moveBoost * 1.0);
  }

  // Hover drone orbits gently with subtle banking tilt
  const hoverDrone = parts.backGear.getObjectByName('hoverDrone');
  if (hoverDrone) {
    hoverDrone.position.y = 0.88 + Math.sin(t * 2.8) * 0.14;
    hoverDrone.position.x = 1.76 + Math.cos(t * 1.4) * 0.06;
    hoverDrone.position.z = -0.32 + Math.sin(t * 1.4) * 0.16;
    hoverDrone.rotation.y = Math.sin(t * 1.1) * 0.35;
    hoverDrone.rotation.z = -Math.sin(t * 1.4) * 0.12;
    const droneRing = hoverDrone.getObjectByName('droneRing');
    if (droneRing) droneRing.rotation.z = t * 2.6;
  }

  // Antenna tips pulse subtly
  parts.accessory.children.forEach((child) => {
    if (child.name === 'antennaTip') {
      const s = 0.92 + Math.sin(t * 4.5) * 0.16;
      child.scale.setScalar(s);
    }
  });

  // Dynamic aura FX animations
  const auraRing1 = parts.aura.getObjectByName('auraRing1');
  const auraRing2 = parts.aura.getObjectByName('auraRing2');
  if (auraRing1) auraRing1.rotation.z = t * (0.85 + moveBoost * 1.3);
  if (auraRing2) auraRing2.rotation.z = -t * (0.65 + moveBoost * 1.1);

  const auraOrbs = parts.aura.getObjectByName('auraOrbs');
  if (auraOrbs) {
    auraOrbs.rotation.y = t * (1.1 + moveBoost * 1.6);
    auraOrbs.children.forEach((orb, idx) => {
      orb.position.y = (idx % 2 === 0 ? 0.55 : -0.55) + Math.sin(t * 2.8 + idx * 1.5) * 0.24;
    });
  }

  const sparkles = parts.aura.getObjectByName('auraSparkles') as THREE.Points | undefined;
  if (sparkles) {
    sparkles.rotation.y = t * (0.25 + moveBoost * 0.65);
    const pos = sparkles.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let py = pos.getY(i) + dt * (0.55 + moveBoost * 0.7);
      if (py > 2.6) py = -1.85;
      pos.setY(i, py);
    }
    pos.needsUpdate = true;
  }

  const flames = parts.aura.getObjectByName('auraFlames') as THREE.Points | undefined;
  if (flames) {
    flames.rotation.y = t * (0.65 + moveBoost * 0.85);
    const pos = flames.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let py = pos.getY(i) + dt * (1.1 + moveBoost * 0.95);
      if (py > 0.75) py = -1.85;
      pos.setY(i, py);
    }
    pos.needsUpdate = true;
  }

  const flameRing = parts.aura.getObjectByName('auraFlameRing');
  if (flameRing) {
    const pulse = 1 + Math.sin(t * 6) * 0.05 + moveBoost * 0.08;
    flameRing.scale.set(pulse, pulse, 1);
  }
}
const ankle = new THREE.Matrix4();
function lowestSole(hip: THREE.Group, leg: THREE.Group, shin: THREE.Group, foot: THREE.Group) {
  leg.updateMatrix();
  shin.updateMatrix();
  foot.updateMatrix();
  const m = ankle
    .makeRotationFromQuaternion(hip.quaternion)
    .multiply(leg.matrix)
    .multiply(shin.matrix)
    .multiply(foot.matrix).elements;
  return m[13] - m[5] * BASE_SHOE_SOLE_DROP - Math.abs(m[1]) * 0.125 + m[9] * (m[9] < 0 ? 0.31 : -0.135);
}
