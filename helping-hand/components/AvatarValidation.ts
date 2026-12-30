import * as THREE from 'three';
import type { AvatarParts } from './Avatar3DModel';

export interface DebugOptions {
  pose?: string;
  scrub?: number;
  speed?: number;
  skeleton?: boolean;
  axes?: boolean;
  pivots?: boolean;
  hands?: boolean;
  plane?: boolean;
  wire?: boolean;
}

export function inspect(p: AvatarParts, options: DebugOptions) {
  const helpers: THREE.Object3D[] = [];
  const chains = [
    [p.hipGroup, p.bodyGroup, p.headGroup],
    [p.bodyGroup, p.leftArm, p.leftForearm, p.leftArm.userData.wrist],
    [p.bodyGroup, p.rightArm, p.rightForearm, p.rightArm.userData.wrist],
    [p.hipGroup, p.leftLeg, p.leftShin, p.leftFoot],
    [p.hipGroup, p.rightLeg, p.rightShin, p.rightFoot],
  ] as THREE.Group[][];
  function wire(value: boolean) {
    p.root.traverse((o) => {
      if (o instanceof THREE.Mesh) for (const mat of [o.material].flat()) mat.wireframe = value;
    });
  }
  if (options.wire) wire(true);
  function attach(parent: THREE.Object3D, o: THREE.Object3D) {
    o.renderOrder = 100;
    parent.add(o);
    helpers.push(o);
  }
  if (options.plane)
    attach(
      p.headGroup,
      new THREE.Mesh(
        new THREE.PlaneGeometry(0.009, 2.7).translate(0, 0, 1.06),
        new THREE.MeshBasicMaterial({ color: 0xff3377, side: THREE.DoubleSide, depthTest: false }),
      ),
    );
  for (const joint of new Set(chains.flat())) {
    if (options.axes || (options.hands && joint.name === 'wrist')) {
      const axes = new THREE.AxesHelper(0.2);
      (axes.material as THREE.Material).depthTest = false;
      attach(joint, axes);
    }
    if (options.pivots)
      attach(
        joint,
        new THREE.Mesh(
          new THREE.SphereGeometry(0.032, 8, 6),
          new THREE.MeshBasicMaterial({ color: 0xff4274, depthTest: false }),
        ),
      );
  }
  const lines = options.skeleton
    ? chains.map((chain) => {
        const geo = new THREE.BufferGeometry().setFromPoints(chain.map(() => new THREE.Vector3()));
        const line = new THREE.Line(
          geo,
          new THREE.LineBasicMaterial({ color: 0xffcc44, depthTest: false }),
        );
        line.frustumCulled = false;
        attach(p.root, line);
        return line;
      })
    : [];
  return {
    update: () =>
      lines.forEach(({ geometry }, i) => {
        const pos = geometry.attributes.position;
        chains[i].forEach((joint, j) => {
          const v = p.root.worldToLocal(joint.getWorldPosition(new THREE.Vector3()));
          pos.setXYZ(j, v.x, v.y, v.z);
        });
        pos.needsUpdate = true;
      }),
    dispose: () => {
      for (const obj of helpers) {
        obj.removeFromParent();
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
          obj.geometry.dispose();
          obj.material.dispose();
        }
      }
      if (options.wire) wire(false);
    },
  };
}
