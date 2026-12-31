import * as THREE from 'three';
import {
  ROADMAP_THEMES,
  resolveRoadmapAccent,
  type LampStyle,
  type RoadmapConfig,
} from '@/lib/roadmapThemes';
import {
  createMilestoneBadgeTexture,
  createSignTexture,
  type JourneyTextureSet,
} from './JourneyTextures';

/* ────────────────────────── ROAD CURVE & CONSTANTS ────────────────────────── */

export const ROAD_CONTROL_POINTS = [
  new THREE.Vector3(-19.0, 0.2, 12.0),
  new THREE.Vector3(-13.8, 0.65, 8.8),
  new THREE.Vector3(-8.4, 1.15, 6.2),
  new THREE.Vector3(-3.2, 1.55, 3.8),
  new THREE.Vector3(2.2, 1.95, 0.8),
  new THREE.Vector3(7.4, 2.35, -1.8),
  new THREE.Vector3(12.2, 2.85, -3.6),
  new THREE.Vector3(16.4, 3.4, -7.2),
  new THREE.Vector3(19.6, 3.9, -12.0),
];

export const ROAD_CURVE = new THREE.CatmullRomCurve3(ROAD_CONTROL_POINTS, false, 'centripetal');
export const ROAD_LENGTH = ROAD_CURVE.getLength();
export const ROAD_SAMPLES = 420;

export const START_T = 0.09;
export const END_T = 0.94;
export const mapT = (f: number) => START_T + Math.min(1, Math.max(0, f)) * (END_T - START_T);

export const ROAD_HALF_W = 1.32;
export const CURB_W = 0.28;
export const TOTAL_HALF_W = ROAD_HALF_W + CURB_W;
export const CURB_H = 0.11;
export const SLAB_DEPTH = 0.36;
export const WORLD_UP = new THREE.Vector3(0, 1, 0);

export interface RoadFrame {
  p: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  normal: THREE.Vector3;
  dist: number;
}

export function frameAt(curve: THREE.Curve<THREE.Vector3>, u: number, len = ROAD_LENGTH): RoadFrame {
  const clamped = Math.min(1, Math.max(0, u));
  const p = curve.getPointAt(clamped);
  const tangent = curve.getTangentAt(clamped).normalize();
  const right = new THREE.Vector3().crossVectors(tangent, WORLD_UP);
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
  right.normalize();
  const normal = new THREE.Vector3().crossVectors(right, tangent).normalize();
  return { p, tangent, right, normal, dist: clamped * len };
}

export function makeFrames(samples = ROAD_SAMPLES): RoadFrame[] {
  const frames: RoadFrame[] = [];
  for (let i = 0; i <= samples; i++) frames.push(frameAt(ROAD_CURVE, i / samples, ROAD_LENGTH));
  return frames;
}

// Precomputed coarse polyline for ultra-fast terrain & prop clearance tests
const CLEARANCE_SAMPLES = 120;
export const ROAD_POLYLINE: THREE.Vector3[] = Array.from({ length: CLEARANCE_SAMPLES + 1 }, (_, i) =>
  ROAD_CURVE.getPointAt(i / CLEARANCE_SAMPLES),
);

/** Returns horizontal XZ distance + closest road height for terrain sculpting and prop placement */
export function nearestRoadInfo(x: number, z: number): { dist: number; roadY: number; u: number } {
  let bestSq = Infinity;
  let bestIdx = 0;
  for (let i = 0; i < ROAD_POLYLINE.length; i++) {
    const pt = ROAD_POLYLINE[i];
    const dx = x - pt.x;
    const dz = z - pt.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestSq) {
      bestSq = dSq;
      bestIdx = i;
    }
  }
  return {
    dist: Math.sqrt(bestSq),
    roadY: ROAD_POLYLINE[bestIdx].y,
    u: bestIdx / CLEARANCE_SAMPLES,
  };
}

/** A ribbon between two (lateral, height) offsets following the road. */
export function buildRibbon(
  frames: RoadFrame[],
  a: [number, number],
  b: [number, number],
  uvScale = 2.6,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const pa = new THREE.Vector3();
  const pb = new THREE.Vector3();

  frames.forEach((f, i) => {
    pa.copy(f.p).addScaledVector(f.right, a[0]).addScaledVector(f.normal, a[1]);
    pb.copy(f.p).addScaledVector(f.right, b[0]).addScaledVector(f.normal, b[1]);
    pos.push(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z);
    const v = f.dist / uvScale;
    uv.push(0, v, 1, v);
    if (i < frames.length - 1) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Thin tension rail running along the guardrail posts at a given lateral & vertical offset */
function buildRailTube(frames: RoadFrame[], offsetX: number, offsetY: number, radius = 0.026): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const step = Math.max(1, Math.floor(frames.length / 64));
  for (let i = 0; i < frames.length; i += step) {
    const f = frames[i];
    pts.push(f.p.clone().addScaledVector(f.right, offsetX).addScaledVector(f.normal, offsetY));
  }
  const last = frames[frames.length - 1];
  pts.push(last.p.clone().addScaledVector(last.right, offsetX).addScaledVector(last.normal, offsetY));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  return new THREE.TubeGeometry(curve, 120, radius, 6, false);
}

/** Evenly spaced centre-line dashes measured by arc length */
function buildDashes(dashLen = 0.9, gap = 1.05, halfW = 0.06, lift = 0.026): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const steps = 4;
  let vc = 0;
  const l = new THREE.Vector3();
  const r = new THREE.Vector3();

  for (let s = 2.0; s + dashLen < ROAD_LENGTH - 2.6; s += dashLen + gap) {
    for (let k = 0; k <= steps; k++) {
      const f = frameAt(ROAD_CURVE, (s + (dashLen * k) / steps) / ROAD_LENGTH);
      l.copy(f.p).addScaledVector(f.right, -halfW).addScaledVector(f.normal, lift);
      r.copy(f.p).addScaledVector(f.right, halfW).addScaledVector(f.normal, lift);
      pos.push(l.x, l.y, l.z, r.x, r.y, r.z);
    }
    for (let k = 0; k < steps; k++) {
      const b = vc + k * 2;
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    vc += (steps + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export interface Checkpoint3DMeta {
  index: number;
  f: number;
  value: number;
  reward: string;
  reached: boolean;
  popTime: number;
  position: THREE.Vector3;
  meshGroup: THREE.Group;
  pinMesh: THREE.Mesh;
  pinMat: THREE.MeshStandardMaterial;
  haloMesh: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
  baseMat: THREE.MeshStandardMaterial;
  ringBurst: THREE.Mesh;
  ringBurstMat: THREE.MeshBasicMaterial;
  badgeSprite: THREE.Sprite;
  badgeMat: THREE.SpriteMaterial;
  labelText: string;
}

export interface RoadLampMeta {
  t: number;
  bulbMat: THREE.MeshBasicMaterial;
  glowSprite: THREE.Sprite;
  glowMat: THREE.SpriteMaterial;
  lit: boolean;
}

export interface JourneyRoadHandle {
  group: THREE.Group;
  frames: RoadFrame[];
  trailGeo: THREE.BufferGeometry;
  trailMat: THREE.MeshStandardMaterial;
  asphaltMat: THREE.MeshStandardMaterial;
  curbMat: THREE.MeshStandardMaterial;
  skirtMat: THREE.MeshStandardMaterial;
  railMat: THREE.MeshStandardMaterial;
  pillarMat: THREE.MeshStandardMaterial;
  pillarCapMat: THREE.MeshStandardMaterial;
  neonMat: THREE.MeshBasicMaterial;
  dashMat: THREE.MeshBasicMaterial;
  gantryMat: THREE.MeshStandardMaterial;
  gantryAccentMat: THREE.MeshStandardMaterial;
  chevronGroup: THREE.Group;
  chevrons: THREE.Mesh[];
  chevronMats: THREE.MeshBasicMaterial[];
  lampGroup: THREE.Group;
  lampMetas: RoadLampMeta[];
  checkpointMetas: Checkpoint3DMeta[];
  goalPosition: THREE.Vector3;
  updateRoadTheme: (cfg: RoadmapConfig, avatarTone: string) => void;
  updateRoadAnimation: (
    envT: number,
    elapsed: number,
    delta: number,
    t: number,
    cur: number,
    travelIntensity: number,
    liveAccent: string,
  ) => void;
  dispose: () => void;
}

export function buildJourneyRoad(
  textures: JourneyTextureSet,
  opts: {
    target: number;
    unit: string;
    numCheckpoints: number;
    initialFraction: number;
    getReward: (index: number) => string;
    initialAccent: string;
  },
): JourneyRoadHandle {
  const group = new THREE.Group();
  const frames = makeFrames(ROAD_SAMPLES);
  const disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];
  const keepGeo = <T extends THREE.BufferGeometry>(g: T) => {
    disposables.push(g);
    return g;
  };
  const keepMat = <T extends THREE.Material>(m: T) => {
    disposables.push(m);
    return m;
  };
  const keepTex = <T extends THREE.Texture>(t: T) => {
    disposables.push(t);
    return t;
  };

  /* ── 1. Road Surface & Curbs ── */
  const asphaltMat = keepMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.asphaltMap,
      bumpMap: textures.asphaltBump,
      bumpScale: 0.025,
      roughness: 0.78,
      metalness: 0.14,
      side: THREE.DoubleSide,
    }),
  );
  const deckGeo = keepGeo(buildRibbon(frames, [-ROAD_HALF_W, 0], [ROAD_HALF_W, 0], 2.8));
  const deckMesh = new THREE.Mesh(deckGeo, asphaltMat);
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  const curbMat = keepMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b6a7a,
      roughness: 0.56,
      metalness: 0.32,
      side: THREE.DoubleSide,
    }),
  );
  [
    buildRibbon(frames, [-TOTAL_HALF_W, CURB_H], [-ROAD_HALF_W, CURB_H]),
    buildRibbon(frames, [-ROAD_HALF_W, CURB_H], [-ROAD_HALF_W, 0]),
    buildRibbon(frames, [ROAD_HALF_W, CURB_H], [TOTAL_HALF_W, CURB_H]),
    buildRibbon(frames, [ROAD_HALF_W, 0], [ROAD_HALF_W, CURB_H]),
  ].forEach((g) => {
    const mesh = new THREE.Mesh(keepGeo(g), curbMat);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    group.add(mesh);
  });

  // Deep structural bridge girders / fascia skirts
  const skirtMat = keepMat(
    new THREE.MeshStandardMaterial({
      color: 0x162936,
      roughness: 0.8,
      metalness: 0.3,
      side: THREE.DoubleSide,
    }),
  );
  [
    buildRibbon(frames, [-TOTAL_HALF_W, CURB_H], [-TOTAL_HALF_W, -SLAB_DEPTH]),
    buildRibbon(frames, [TOTAL_HALF_W, CURB_H], [TOTAL_HALF_W, -SLAB_DEPTH]),
    buildRibbon(frames, [-TOTAL_HALF_W, -SLAB_DEPTH], [TOTAL_HALF_W, -SLAB_DEPTH]),
  ].forEach((g) => {
    const m = new THREE.Mesh(keepGeo(g), skirtMat);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  });

  // Under-deck crossbeams (realistic bridge engineering detail)
  const crossBeamGeo = keepGeo(new THREE.BoxGeometry(TOTAL_HALF_W * 2.04, 0.14, 0.24));
  for (let i = 1; i < 24; i++) {
    const fr = frameAt(ROAD_CURVE, i / 24);
    const cb = new THREE.Mesh(crossBeamGeo, skirtMat);
    cb.position.copy(fr.p).addScaledVector(fr.normal, -SLAB_DEPTH - 0.05);
    cb.rotation.y = Math.atan2(fr.tangent.x, fr.tangent.z);
    cb.castShadow = true;
    group.add(cb);
  }

  /* ── 2. Guardrails & Tension Cables ── */
  const railMat = keepMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c7c8d,
      roughness: 0.42,
      metalness: 0.65,
    }),
  );
  for (const side of [-1, 1]) {
    const ox = side * (TOTAL_HALF_W - 0.07);
    const topRail = new THREE.Mesh(keepGeo(buildRailTube(frames, ox, CURB_H + 0.52, 0.032)), railMat);
    const midRail = new THREE.Mesh(keepGeo(buildRailTube(frames, ox, CURB_H + 0.28, 0.018)), railMat);
    topRail.castShadow = true;
    group.add(topRail, midRail);
  }

  const postGeo = keepGeo(new THREE.BoxGeometry(0.065, 0.58, 0.065));
  const postCount = 34;
  const postInst = new THREE.InstancedMesh(postGeo, railMat, postCount * 2);
  postInst.castShadow = true;
  const dummy = new THREE.Object3D();
  let pIdx = 0;
  for (let i = 1; i <= postCount; i++) {
    const u = 0.03 + (i / (postCount + 1)) * 0.91;
    const fr = frameAt(ROAD_CURVE, u);
    const yaw = Math.atan2(fr.tangent.x, fr.tangent.z);
    for (const side of [-1, 1]) {
      dummy.position
        .copy(fr.p)
        .addScaledVector(fr.right, side * (TOTAL_HALF_W - 0.07))
        .addScaledVector(fr.normal, CURB_H + 0.27);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(pIdx++, dummy.matrix);
    }
  }
  postInst.instanceMatrix.needsUpdate = true;
  group.add(postInst);

  /* ── 3. Edge Lines, Neon Curb Trim, Traveled Glow & Dashes ── */
  const edgeLineMat = keepMat(
    new THREE.MeshBasicMaterial({
      color: 0xf1f5f9,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    }),
  );
  [
    buildRibbon(frames, [-ROAD_HALF_W + 0.1, 0.012], [-ROAD_HALF_W + 0.16, 0.012]),
    buildRibbon(frames, [ROAD_HALF_W - 0.16, 0.012], [ROAD_HALF_W - 0.1, 0.012]),
  ].forEach((g) => group.add(new THREE.Mesh(keepGeo(g), edgeLineMat)));

  const neonMat = keepMat(
    new THREE.MeshBasicMaterial({
      color: opts.initialAccent,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    }),
  );
  [
    buildRibbon(frames, [-TOTAL_HALF_W + 0.02, CURB_H + 0.008], [-TOTAL_HALF_W + 0.075, CURB_H + 0.008]),
    buildRibbon(frames, [TOTAL_HALF_W - 0.075, CURB_H + 0.008], [TOTAL_HALF_W - 0.02, CURB_H + 0.008]),
  ].forEach((g) => group.add(new THREE.Mesh(keepGeo(g), neonMat)));

  const trailMat = keepMat(
    new THREE.MeshStandardMaterial({
      color: opts.initialAccent,
      emissive: opts.initialAccent,
      emissiveIntensity: 1.15,
      roughness: 0.25,
      metalness: 0.3,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    }),
  );
  const trailGeo = keepGeo(buildRibbon(frames, [-0.28, 0.017], [0.28, 0.017]));
  group.add(new THREE.Mesh(trailGeo, trailMat));

  const dashMat = keepMat(
    new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    }),
  );
  group.add(new THREE.Mesh(keepGeo(buildDashes()), dashMat));

  /* ── 4. Animated Forward Energy Chevrons ── */
  const chevronShape = new THREE.Shape();
  chevronShape.moveTo(-0.46, -0.2);
  chevronShape.lineTo(0, 0.24);
  chevronShape.lineTo(0.46, -0.2);
  chevronShape.lineTo(0.32, -0.32);
  chevronShape.lineTo(0, 0.02);
  chevronShape.lineTo(-0.32, -0.32);
  chevronShape.closePath();
  const chevronGeo = keepGeo(new THREE.ShapeGeometry(chevronShape));
  chevronGeo.rotateX(Math.PI / 2);

  const chevronGroup = new THREE.Group();
  const chevrons: THREE.Mesh[] = [];
  const chevronMats: THREE.MeshBasicMaterial[] = [];
  const chevronCount = 11;
  for (let i = 0; i < chevronCount; i++) {
    const cMat = keepMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const cm = new THREE.Mesh(chevronGeo, cMat);
    chevronGroup.add(cm);
    chevrons.push(cm);
    chevronMats.push(cMat);
  }
  group.add(chevronGroup);

  /* ── 5. Tapered Bridge Piers with Flared Footings (descend deep into water/valley) ── */
  const pillarMat = keepMat(
    new THREE.MeshStandardMaterial({ color: 0x263844, roughness: 0.78, metalness: 0.2 }),
  );
  const pillarCapMat = keepMat(
    new THREE.MeshStandardMaterial({ color: 0x3b5866, roughness: 0.52, metalness: 0.4 }),
  );
  [0.12, 0.26, 0.4, 0.54, 0.68, 0.82, 0.94].forEach((pf) => {
    const fr = frameAt(ROAD_CURVE, pf);
    const g = new THREE.Group();
    const topY = fr.p.y - SLAB_DEPTH;
    const baseY = -14; // extends cleanly below seabed / canyon floor
    const colH = topY - baseY;

    const col = new THREE.Mesh(keepGeo(new THREE.CylinderGeometry(0.42, 0.62, colH, 12)), pillarMat);
    col.position.y = baseY + colH / 2;
    col.castShadow = true;
    col.receiveShadow = true;
    g.add(col);

    // Flared capital / pier head
    const cap = new THREE.Mesh(
      keepGeo(new THREE.BoxGeometry(TOTAL_HALF_W * 2.15, 0.28, 0.78)),
      pillarCapMat,
    );
    cap.position.y = topY - 0.06;
    cap.rotation.y = Math.atan2(fr.tangent.x, fr.tangent.z);
    cap.castShadow = true;
    g.add(cap);

    // Decorative twin arch collar ring
    const collar = new THREE.Mesh(
      keepGeo(new THREE.CylinderGeometry(0.55, 0.58, 0.22, 12)),
      pillarCapMat,
    );
    collar.position.y = topY - 0.42;
    g.add(collar);

    g.position.set(fr.p.x, 0, fr.p.z);
    group.add(g);
  });

  /* ── 6. Theme-Reactive Roadside Lamps (5 distinct silhouettes!) ── */
  const lampGroup = new THREE.Group();
  const lampMetas: RoadLampMeta[] = [];
  const lampPostMat = keepMat(
    new THREE.MeshStandardMaterial({ color: 0x2a3b47, roughness: 0.48, metalness: 0.62 }),
  );
  const lampAccentMat = keepMat(
    new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.75, metalness: 0.2 }),
  );
  const lampCount = 13;
  const lampHolders: { side: number; g: THREE.Group; styles: Record<LampStyle, THREE.Group> }[] = [];

  for (let i = 1; i < lampCount; i++) {
    const pt = i / lampCount;
    const fr = frameAt(ROAD_CURVE, pt);
    const side = i % 2 === 0 ? 1 : -1;
    const lg = new THREE.Group();
    lg.position.copy(fr.p).addScaledVector(fr.right, side * (TOTAL_HALF_W + 0.14));
    lg.rotation.y = Math.atan2(fr.tangent.x, fr.tangent.z);

    const bulbMat = keepMat(
      new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.5 }),
    );
    const glowMat = keepMat(
      new THREE.SpriteMaterial({
        map: textures.sparkSprite,
        color: opts.initialAccent,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const glowSprite = new THREE.Sprite(glowMat);
    glowSprite.position.set(-side * 0.22, 1.5, 0);
    glowSprite.scale.set(1.3, 1.3, 1);
    lg.add(glowSprite);

    // Style A: Modern curved highway pylon
    const modern = new THREE.Group();
    const mStem = new THREE.Mesh(keepGeo(new THREE.CylinderGeometry(0.035, 0.055, 1.65, 8)), lampPostMat);
    mStem.position.y = 0.82;
    mStem.castShadow = true;
    const mArm = new THREE.Mesh(keepGeo(new THREE.BoxGeometry(0.42, 0.045, 0.07)), lampPostMat);
    mArm.position.set(-side * 0.18, 1.64, 0);
    const mBulb = new THREE.Mesh(keepGeo(new THREE.BoxGeometry(0.2, 0.04, 0.09)), bulbMat);
    mBulb.position.set(-side * 0.3, 1.6, 0);
    modern.add(mStem, mArm, mBulb);

    // Style B: Rustic wooden / iron trail lantern
    const lantern = new THREE.Group();
    const lPost = new THREE.Mesh(keepGeo(new THREE.CylinderGeometry(0.05, 0.065, 1.48, 6)), lampAccentMat);
    lPost.position.y = 0.74;
    const lHook = new THREE.Mesh(keepGeo(new THREE.BoxGeometry(0.32, 0.05, 0.05)), lampPostMat);
    lHook.position.set(-side * 0.14, 1.44, 0);
    const lCap = new THREE.Mesh(keepGeo(new THREE.ConeGeometry(0.16, 0.14, 6)), lampPostMat);
    lCap.position.set(-side * 0.24, 1.34, 0);
    const lGlass = new THREE.Mesh(keepGeo(new THREE.CylinderGeometry(0.09, 0.08, 0.18, 6)), bulbMat);
    lGlass.position.set(-side * 0.24, 1.2, 0);
    lantern.add(lPost, lHook, lCap, lGlass);

    // Style C: Japanese stone Toro lantern
    const toro = new THREE.Group();
    const tBase = new THREE.Mesh(keepGeo(new THREE.CylinderGeometry(0.16, 0.22, 0.22, 6)), lampAccentMat);
    tBase.position.y = 0.11;
    const tStem = new THREE.Mesh(keepGeo(new THREE.CylinderGeometry(0.09, 0.12, 0.85, 6)), lampAccentMat);
    tStem.position.y = 0.62;
    const tLight = new THREE.Mesh(keepGeo(new THREE.BoxGeometry(0.18, 0.2, 0.18)), bulbMat);
    tLight.position.y = 1.15;
    const tRoof = new THREE.Mesh(keepGeo(new THREE.ConeGeometry(0.32, 0.22, 4)), lampAccentMat);
    tRoof.position.y = 1.34;
    tRoof.rotation.y = Math.PI / 4;
    toro.add(tBase, tStem, tLight, tRoof);

    // Style D: Volcanic iron brazier
    const brazier = new THREE.Group();
    const bStand = new THREE.Mesh(keepGeo(new THREE.CylinderGeometry(0.07, 0.14, 1.0, 6)), lampPostMat);
    bStand.position.y = 0.5;
    const bBowl = new THREE.Mesh(keepGeo(new THREE.CylinderGeometry(0.24, 0.12, 0.22, 6)), lampPostMat);
    bBowl.position.y = 1.06;
    const bFire = new THREE.Mesh(keepGeo(new THREE.OctahedronGeometry(0.16, 0)), bulbMat);
    bFire.position.y = 1.28;
    bFire.scale.set(1, 1.4, 1);
    brazier.add(bStand, bBowl, bFire);

    // Style E: Floating crystal sconce
    const crystal = new THREE.Group();
    const cPed = new THREE.Mesh(keepGeo(new THREE.CylinderGeometry(0.06, 0.14, 0.9, 6)), lampAccentMat);
    cPed.position.y = 0.45;
    const cGem = new THREE.Mesh(keepGeo(new THREE.OctahedronGeometry(0.18, 0)), bulbMat);
    cGem.position.y = 1.25;
    cGem.scale.set(0.85, 1.45, 0.85);
    crystal.add(cPed, cGem);

    lg.add(modern, lantern, toro, brazier, crystal);
    lampGroup.add(lg);
    lampHolders.push({ side, g: lg, styles: { modern, lantern, toro, brazier, crystal } });
    lampMetas.push({ t: pt, bulbMat, glowSprite, glowMat, lit: false });
  }
  group.add(lampGroup);

  /* ── 7. Grounded Start Gate with Crisp Canvas Sign & Fluttering Banners ── */
  const gantryMat = keepMat(
    new THREE.MeshStandardMaterial({ color: 0x2f4d5e, metalness: 0.72, roughness: 0.34 }),
  );
  const gantryAccentMat = keepMat(
    new THREE.MeshStandardMaterial({
      color: opts.initialAccent,
      emissive: opts.initialAccent,
      emissiveIntensity: 0.65,
      roughness: 0.3,
    }),
  );

  const startFrame = frames[0];
  const startGroup = new THREE.Group();
  startGroup.position.copy(startFrame.p);
  startGroup.rotation.y = Math.atan2(startFrame.tangent.x, startFrame.tangent.z);

  // Extended start apron plaza
  const startApron = new THREE.Mesh(keepGeo(new THREE.BoxGeometry(4.2, 0.38, 2.2)), curbMat);
  startApron.position.set(0, -0.17, 0);
  startApron.receiveShadow = true;
  startGroup.add(startApron);

  const flagMeshes: THREE.Mesh[] = [];
  [-1.95, 1.95].forEach((x) => {
    const base = new THREE.Mesh(keepGeo(new THREE.CylinderGeometry(0.28, 0.36, 0.24, 12)), gantryMat);
    base.position.set(x, 0.12, 0);
    const post = new THREE.Mesh(keepGeo(new THREE.CylinderGeometry(0.11, 0.14, 4.1, 12)), gantryMat);
    post.position.set(x, 2.1, 0);
    post.castShadow = true;
    const cap = new THREE.Mesh(keepGeo(new THREE.SphereGeometry(0.16, 12, 10)), gantryAccentMat);
    cap.position.set(x, 4.22, 0);
    startGroup.add(base, post, cap);

    // Side pennant banners
    const flag = new THREE.Mesh(
      keepGeo(new THREE.PlaneGeometry(0.45, 1.35, 1, 4)),
      keepMat(
        new THREE.MeshStandardMaterial({
          color: opts.initialAccent,
          emissive: opts.initialAccent,
          emissiveIntensity: 0.35,
          side: THREE.DoubleSide,
          roughness: 0.65,
        }),
      ),
    );
    flag.position.set(x + (x < 0 ? -0.32 : 0.32), 2.85, 0);
    flagMeshes.push(flag);
    startGroup.add(flag);
  });

  const crossbeam = new THREE.Mesh(keepGeo(new THREE.BoxGeometry(4.3, 0.2, 0.26)), gantryMat);
  crossbeam.position.set(0, 3.92, 0);
  crossbeam.castShadow = true;
  startGroup.add(crossbeam);

  const startSignTex = keepTex(
    createSignTexture('START', 'BEGIN JOURNEY', {
      bg: '#081b26',
      border: opts.initialAccent,
      color: '#ffffff',
      accent: '#7dd3fc',
    }),
  );
  const startSignMat = keepMat(
    new THREE.MeshBasicMaterial({ map: startSignTex, side: THREE.DoubleSide }),
  );
  const startSign = new THREE.Mesh(keepGeo(new THREE.PlaneGeometry(2.4, 0.75)), startSignMat);
  startSign.position.set(0, 3.45, 0.14);
  const startSignBack = new THREE.Mesh(keepGeo(new THREE.PlaneGeometry(2.4, 0.75)), startSignMat);
  startSignBack.position.set(0, 3.45, -0.14);
  startSignBack.rotation.y = Math.PI;
  startGroup.add(startSign, startSignBack);

  const checkerMat = keepMat(
    new THREE.MeshBasicMaterial({ map: textures.checkerMap, side: THREE.DoubleSide }),
  );
  const startLine = new THREE.Mesh(keepGeo(new THREE.PlaneGeometry(ROAD_HALF_W * 2, 0.36)), checkerMat);
  startLine.rotation.x = -Math.PI / 2;
  startLine.position.set(0, 0.025, 0.7);
  startGroup.add(startLine);

  group.add(startGroup);

  /* ── 8. Grand Summit Finish Monument Plaza ── */
  const endFrame = frames[frames.length - 1];
  const goalPosition = endFrame.p.clone();
  const goalGroup = new THREE.Group();
  goalGroup.position.copy(endFrame.p);
  goalGroup.rotation.y = Math.atan2(endFrame.tangent.x, endFrame.tangent.z);

  // Tiered circular Victory Plaza supported by a solid deep stone column
  const summitBase = new THREE.Mesh(
    keepGeo(new THREE.CylinderGeometry(2.9, 2.3, 18.0, 24)),
    pillarMat,
  );
  summitBase.position.y = -9.1;
  goalGroup.add(summitBase);

  const plazaTier1 = new THREE.Mesh(
    keepGeo(new THREE.CylinderGeometry(3.2, 3.45, 0.32, 36)),
    curbMat,
  );
  plazaTier1.position.y = -0.05;
  plazaTier1.receiveShadow = true;
  plazaTier1.castShadow = true;
  goalGroup.add(plazaTier1);

  const plazaTier2 = new THREE.Mesh(
    keepGeo(new THREE.CylinderGeometry(2.1, 2.4, 0.24, 32)),
    gantryMat,
  );
  plazaTier2.position.y = 0.16;
  plazaTier2.receiveShadow = true;
  goalGroup.add(plazaTier2);

  // Perimeter golden plaza rim ring
  const goldMat = keepMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.9,
    }),
  );
  const plazaRim = new THREE.Mesh(keepGeo(new THREE.TorusGeometry(3.15, 0.055, 10, 48)), goldMat);
  plazaRim.rotation.x = Math.PI / 2;
  plazaRim.position.y = 0.13;
  goalGroup.add(plazaRim);

  // Small perimeter victory bollards around the summit plaza
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    if (Math.cos(ang) < -0.55) continue; // keep entrance open
    const bx = Math.sin(ang) * 2.85;
    const bz = Math.cos(ang) * 2.85;
    const bollard = new THREE.Mesh(keepGeo(new THREE.CylinderGeometry(0.08, 0.11, 0.72, 10)), gantryMat);
    bollard.position.set(bx, 0.44, bz);
    const tip = new THREE.Mesh(keepGeo(new THREE.SphereGeometry(0.09, 10, 8)), goldMat);
    tip.position.set(bx, 0.86, bz);
    goalGroup.add(bollard, tip);
  }

  // Ornate twin-pillar Victory Arch behind the trophy
  const goalArchRing = new THREE.Mesh(keepGeo(new THREE.TorusGeometry(2.6, 0.12, 12, 48, Math.PI)), goldMat);
  goalArchRing.position.set(0, 1.5, -1.6);
  goalGroup.add(goalArchRing);
  [-2.6, 2.6].forEach((x) => {
    const p = new THREE.Mesh(keepGeo(new THREE.CylinderGeometry(0.14, 0.18, 1.65, 12)), gantryMat);
    p.position.set(x, 0.82, -1.6);
    goalGroup.add(p);
  });

  const finishSignTex = keepTex(
    createSignTexture('FINISH', `${opts.target} ${opts.unit}`, {
      bg: '#1c1507',
      border: '#fbbf24',
      color: '#fef3c7',
      accent: '#fbbf24',
    }),
  );
  const finishSignMat = keepMat(new THREE.MeshBasicMaterial({ map: finishSignTex, side: THREE.DoubleSide }));
  const finishSign = new THREE.Mesh(keepGeo(new THREE.PlaneGeometry(2.3, 0.72)), finishSignMat);
  finishSign.position.set(0, 4.45, -1.6);
  goalGroup.add(finishSign);

  const finishLine = new THREE.Mesh(keepGeo(new THREE.PlaneGeometry(ROAD_HALF_W * 2, 0.36)), checkerMat);
  finishLine.rotation.x = -Math.PI / 2;
  finishLine.position.set(0, 0.13, -1.55);
  goalGroup.add(finishLine);

  // Rotating golden crystal trophy + astrolabe rings
  const beaconMat = keepMat(
    new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.35,
      roughness: 0.12,
      metalness: 0.92,
    }),
  );
  const trophyCore = new THREE.Mesh(keepGeo(new THREE.OctahedronGeometry(0.88, 0)), beaconMat);
  trophyCore.position.y = 1.95;
  trophyCore.castShadow = true;
  const trophyRing1 = new THREE.Mesh(keepGeo(new THREE.TorusGeometry(1.38, 0.06, 14, 48)), beaconMat);
  trophyRing1.position.y = 1.95;
  const trophyRing2 = new THREE.Mesh(keepGeo(new THREE.TorusGeometry(1.72, 0.04, 14, 48)), beaconMat);
  trophyRing2.position.y = 1.95;
  trophyRing2.rotation.x = Math.PI / 3;
  goalGroup.add(trophyCore, trophyRing1, trophyRing2);

  // Soft vertical golden sky beam
  const goalBeam = new THREE.Mesh(
    keepGeo(new THREE.CylinderGeometry(0.24, 0.9, 18, 20, 1, true)),
    keepMat(
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  goalBeam.position.y = 9.0;
  goalGroup.add(goalBeam);

  const goalPulseRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const pr = new THREE.Mesh(
      keepGeo(new THREE.TorusGeometry(0.82, 0.045, 10, 32)),
      keepMat(
        new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.5,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    pr.rotation.x = Math.PI / 2;
    pr.position.y = 1.8 + i * 3.8;
    goalGroup.add(pr);
    goalPulseRings.push(pr);
  }
  group.add(goalGroup);

  /* ── 9. Grounded Roadside Milestone Stations with Crisp Distance Badges ── */
  const checkpointMetas: Checkpoint3DMeta[] = [];
  const cpGroup = new THREE.Group();
  const geoReached = keepGeo(new THREE.OctahedronGeometry(0.36, 0));
  const geoPending = keepGeo(new THREE.DodecahedronGeometry(0.32, 0));

  for (let i = 1; i <= opts.numCheckpoints; i++) {
    const f = i / opts.numCheckpoints;
    // Leave room for the finish gantry without awarding the last pin early.
    const fr = frameAt(ROAD_CURVE, mapT(i / (opts.numCheckpoints + 0.25)));
    const isReached = opts.initialFraction >= f;
    const milestoneVal = Math.round(opts.target * (i / opts.numCheckpoints) * 10) / 10;
    const labelText = `${milestoneVal} ${opts.unit}`;
    const rewardText = opts.getReward(i - 1) || `Milestone ${i} Reward`;

    // Turnout deck attached solidly to the right curb
    const sideOffset = TOTAL_HALF_W + 0.92;
    const roadsidePos = fr.p.clone().addScaledVector(fr.right, sideOffset);
    const g = new THREE.Group();
    g.position.copy(roadsidePos);

    // Bridge connector linking the road to the turnout platform
    const bridgeGeo = keepGeo(new THREE.BoxGeometry(1.15, 0.22, 1.35));
    const connector = new THREE.Mesh(bridgeGeo, curbMat);
    connector.position.copy(fr.right).multiplyScalar(-0.62);
    connector.position.y = -0.09;
    connector.rotation.y = Math.atan2(fr.tangent.x, fr.tangent.z);
    connector.receiveShadow = true;
    g.add(connector);

    // Deep support pier descending into ground/water
    const pier = new THREE.Mesh(
      keepGeo(new THREE.CylinderGeometry(0.28, 0.42, roadsidePos.y + 14, 10)),
      pillarMat,
    );
    pier.position.y = -(roadsidePos.y + 14) / 2 - 0.12;
    g.add(pier);

    const baseMat = keepMat(
      new THREE.MeshStandardMaterial({
        color: isReached ? 0x164e63 : 0x1f2f3d,
        roughness: 0.42,
        metalness: 0.65,
      }),
    );
    const cpPlatform = new THREE.Mesh(keepGeo(new THREE.CylinderGeometry(0.76, 0.88, 0.2, 24)), baseMat);
    cpPlatform.position.y = 0.04;
    cpPlatform.receiveShadow = true;
    cpPlatform.castShadow = true;
    g.add(cpPlatform);

    const pinColor = isReached ? opts.initialAccent : '#f59e0b';
    const pinMat = keepMat(
      new THREE.MeshStandardMaterial({
        color: pinColor,
        emissive: pinColor,
        emissiveIntensity: isReached ? 1.15 : 0.55,
        roughness: 0.2,
        metalness: 0.8,
      }),
    );
    const pinMesh = new THREE.Mesh(isReached ? geoReached : geoPending, pinMat);
    pinMesh.position.y = 1.05;
    pinMesh.castShadow = true;
    g.add(pinMesh);

    const stem = new THREE.Mesh(
      keepGeo(new THREE.CylinderGeometry(0.055, 0.085, 0.88, 8)),
      gantryMat,
    );
    stem.position.y = 0.52;
    g.add(stem);

    const haloMat = keepMat(
      new THREE.MeshBasicMaterial({
        color: pinColor,
        wireframe: true,
        transparent: true,
        opacity: isReached ? 0.72 : 0.38,
      }),
    );
    const halo = new THREE.Mesh(keepGeo(new THREE.TorusGeometry(0.56, 0.025, 8, 24)), haloMat);
    halo.position.y = 1.05;
    halo.rotation.x = Math.PI / 2;
    g.add(halo);

    // Floating crisp milestone distance badge
    const badgeTex = keepTex(createMilestoneBadgeTexture(labelText, isReached, opts.initialAccent));
    const badgeMat = keepMat(
      new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false }),
    );
    const badgeSprite = new THREE.Sprite(badgeMat);
    badgeSprite.position.y = 1.98;
    badgeSprite.scale.set(1.85, 0.69, 1);
    badgeSprite.renderOrder = 10;
    g.add(badgeSprite);

    // Unlock shockwave burst
    const ringBurstMat = keepMat(
      new THREE.MeshBasicMaterial({
        color: opts.initialAccent,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const ringBurst = new THREE.Mesh(keepGeo(new THREE.RingGeometry(0.38, 0.66, 32)), ringBurstMat);
    ringBurst.rotation.x = -Math.PI / 2;
    ringBurst.position.y = 0.2;
    g.add(ringBurst);

    cpGroup.add(g);
    checkpointMetas.push({
      index: i,
      f,
      value: milestoneVal,
      reward: rewardText,
      reached: isReached,
      popTime: 0,
      position: roadsidePos,
      meshGroup: g,
      pinMesh,
      pinMat,
      haloMesh: halo,
      haloMat,
      baseMat,
      ringBurst,
      ringBurstMat,
      badgeSprite,
      badgeMat,
      labelText,
    });
  }
  group.add(cpGroup);

  /* ── Theme switcher ── */
  const refreshBadge = (m: Checkpoint3DMeta, accent: string) => {
    const oldMap = m.badgeMat.map;
    const nextMap = createMilestoneBadgeTexture(m.labelText, m.reached, accent);
    m.badgeMat.map = nextMap;
    m.badgeMat.needsUpdate = true;
    oldMap?.dispose();
    const idx = disposables.indexOf(oldMap as THREE.Texture);
    if (idx >= 0) disposables.splice(idx, 1);
    disposables.push(nextMap);
  };

  const updateRoadTheme = (cfg: RoadmapConfig, avatarTone: string) => {
    const palette = ROADMAP_THEMES[cfg.theme] || ROADMAP_THEMES.ocean;
    const accent = resolveRoadmapAccent(cfg, avatarTone);

    // Highway deck textures & physical materials
    switch (cfg.roadStyle) {
      case 'stone':
        asphaltMat.map = textures.stoneMap;
        asphaltMat.bumpMap = textures.stoneBump;
        asphaltMat.bumpScale = 0.055;
        asphaltMat.color.setHex(palette.isLight ? 0xeef2f6 : 0xb8c2cc);
        asphaltMat.roughness = 0.86;
        asphaltMat.metalness = 0.05;
        asphaltMat.transparent = false;
        asphaltMat.opacity = 1;
        curbMat.color.setHex(palette.isLight ? 0x9ca3af : 0x64748b);
        curbMat.metalness = 0.08;
        skirtMat.color.setHex(0x475569);
        pillarMat.color.setHex(0x52606d);
        pillarCapMat.color.setHex(0x6b7b8c);
        railMat.color.setHex(0x4b5563);
        dashMat.opacity = 0.55;
        neonMat.color.set(accent);
        break;
      case 'wood':
        asphaltMat.map = textures.woodMap;
        asphaltMat.bumpMap = textures.woodBump;
        asphaltMat.bumpScale = 0.048;
        asphaltMat.color.setHex(0xffffff);
        asphaltMat.roughness = 0.84;
        asphaltMat.metalness = 0.04;
        asphaltMat.transparent = false;
        asphaltMat.opacity = 1;
        curbMat.color.setHex(0x5e3a21);
        curbMat.metalness = 0.05;
        skirtMat.color.setHex(0x3f2615);
        pillarMat.color.setHex(0x4a2c18);
        pillarCapMat.color.setHex(0x6b4226);
        railMat.color.setHex(0x7c4d2c);
        dashMat.opacity = 0.42;
        neonMat.color.setHex(0xfbbf24);
        break;
      case 'obsidian':
        asphaltMat.map = null;
        asphaltMat.bumpMap = textures.asphaltBump;
        asphaltMat.bumpScale = 0.008;
        asphaltMat.color.setHex(0x0b0f17);
        asphaltMat.roughness = 0.2;
        asphaltMat.metalness = 0.88;
        asphaltMat.transparent = false;
        asphaltMat.opacity = 1;
        curbMat.color.setHex(0x334155);
        curbMat.metalness = 0.86;
        skirtMat.color.setHex(0x070a10);
        pillarMat.color.setHex(0x141a26);
        pillarCapMat.color.setHex(0x2d3748);
        railMat.color.setHex(0x475569);
        dashMat.opacity = 0.85;
        neonMat.color.set(accent);
        break;
      case 'crystal':
        asphaltMat.map = null;
        asphaltMat.bumpMap = null;
        asphaltMat.color.set(accent);
        asphaltMat.roughness = 0.1;
        asphaltMat.metalness = 0.28;
        asphaltMat.transparent = true;
        asphaltMat.opacity = 0.46;
        curbMat.color.setHex(0xdbeafe);
        curbMat.metalness = 0.45;
        skirtMat.color.setHex(palette.mountainColor);
        pillarMat.color.setHex(0x64748b);
        pillarCapMat.color.setHex(0x94a3b8);
        railMat.color.setHex(0xe2e8f0);
        dashMat.opacity = 0.85;
        neonMat.color.set(accent);
        break;
      case 'gold':
        asphaltMat.map = textures.asphaltMap;
        asphaltMat.bumpMap = textures.asphaltBump;
        asphaltMat.bumpScale = 0.018;
        asphaltMat.color.setHex(0xdee6ee);
        asphaltMat.roughness = 0.48;
        asphaltMat.metalness = 0.35;
        asphaltMat.transparent = false;
        asphaltMat.opacity = 1;
        curbMat.color.setHex(0xd97706);
        curbMat.metalness = 0.9;
        skirtMat.color.setHex(0x292524);
        pillarMat.color.setHex(0x3a322c);
        pillarCapMat.color.setHex(0xd97706);
        railMat.color.setHex(0xfbbf24);
        dashMat.opacity = 0.9;
        neonMat.color.setHex(0xfbbf24);
        break;
      default:
        // 'neon'
        asphaltMat.map = textures.asphaltMap;
        asphaltMat.bumpMap = textures.asphaltBump;
        asphaltMat.bumpScale = 0.025;
        asphaltMat.color.setHex(palette.isLight ? 0xeef2f6 : 0xffffff);
        asphaltMat.roughness = 0.78;
        asphaltMat.metalness = 0.14;
        asphaltMat.transparent = false;
        asphaltMat.opacity = 1;
        curbMat.color.setHex(palette.isLight ? 0x94a3b8 : 0x3b697c);
        curbMat.metalness = 0.36;
        skirtMat.color.setHex(palette.mountainColor);
        pillarMat.color.setHex(palette.isLight ? 0x64748b : 0x1a303d);
        pillarCapMat.color.setHex(palette.isLight ? 0x94a3b8 : 0x2f5669);
        railMat.color.setHex(palette.isLight ? 0x64748b : 0x4b778c);
        dashMat.opacity = 0.9;
        neonMat.color.set(accent);
        break;
    }
    asphaltMat.needsUpdate = true;

    trailMat.color.set(accent);
    trailMat.emissive.set(accent);
    gantryAccentMat.color.set(accent);
    gantryAccentMat.emissive.set(accent);
    chevronGroup.visible = cfg.showChevrons;
    lampGroup.visible = cfg.showPylons;

    // Switch roadside lamp silhouette per biome!
    const lampStyle = palette.lampStyle;
    lampAccentMat.color.setHex(
      lampStyle === 'toro'
        ? 0x9ca3af
        : lampStyle === 'crystal'
          ? 0xe2e8f0
          : 0x6b4b32,
    );
    lampHolders.forEach(({ styles }) => {
      (Object.keys(styles) as LampStyle[]).forEach((k) => {
        styles[k].visible = k === lampStyle;
      });
    });

    lampMetas.forEach((lm) => {
      if (lm.lit) {
        const bulbHex = lampStyle === 'brazier' ? 0xff7b24 : lampStyle === 'toro' ? 0xfde68a : accent;
        lm.bulbMat.color.set(bulbHex);
        lm.glowMat.color.set(bulbHex);
      }
    });

    checkpointMetas.forEach((m) => {
      const col = m.reached ? accent : '#f59e0b';
      m.pinMat.color.set(col);
      m.pinMat.emissive.set(col);
      m.haloMat.color.set(col);
      m.ringBurstMat.color.set(accent);
      refreshBadge(m, accent);
    });
  };

  let lastAccent = opts.initialAccent;
  const updateRoadAnimation = (
    envT: number,
    elapsed: number,
    delta: number,
    t: number,
    cur: number,
    travelIntensity: number,
    liveAccent: string,
  ) => {
    const activeSegments = Math.max(1, Math.min(ROAD_SAMPLES, Math.floor(t * ROAD_SAMPLES)));
    trailGeo.setDrawRange(0, activeSegments * 6);

    trailMat.emissiveIntensity = 1.0 + Math.sin(envT * 3.4) * 0.25 + travelIntensity * 0.55;
    neonMat.opacity = 0.68 + Math.sin(envT * 2.6) * 0.22;
    gantryAccentMat.emissiveIntensity = 0.65 + Math.sin(envT * 3.0) * 0.28;

    // Gentle fluttering pennant banners on start gate
    flagMeshes.forEach((flag, idx) => {
      flag.rotation.y = Math.sin(elapsed * 2.8 + idx * 1.4) * 0.22;
      flag.rotation.z = Math.cos(elapsed * 2.2 + idx) * 0.05;
    });

    // Forward energy chevrons
    for (let i = 0; i < chevronCount; i++) {
      const cm = chevrons[i];
      const cMat = chevronMats[i];
      const phase = (i / chevronCount + envT * 0.22) % 1;
      const cu = phase * t;
      if (cu < 0.03 || t < 0.08) {
        cMat.opacity = 0;
        continue;
      }
      const cf = frameAt(ROAD_CURVE, cu);
      cm.position.copy(cf.p).addScaledVector(cf.normal, 0.048);
      cm.rotation.order = 'YXZ';
      cm.rotation.set(
        -Math.asin(Math.max(-0.5, Math.min(0.5, cf.tangent.y))),
        Math.atan2(cf.tangent.x, cf.tangent.z),
        0,
      );
      cMat.opacity = Math.sin(phase * Math.PI) * (0.42 + travelIntensity * 0.35);
    }

    // Dynamic roadside lamps light up as avatar passes
    lampMetas.forEach((lm, idx) => {
      const shouldLit = t >= lm.t;
      if (shouldLit !== lm.lit) {
        lm.lit = shouldLit;
        lm.bulbMat.color.set(shouldLit ? liveAccent : '#475569');
        lm.bulbMat.opacity = shouldLit ? 0.98 : 0.42;
        lm.glowMat.color.set(liveAccent);
      }
      lm.glowMat.opacity = lm.lit ? 0.42 + Math.sin(elapsed * 3.1 + idx) * 0.08 : 0;
    });

    // Trophy & victory rings
    trophyCore.rotation.y = elapsed * 1.5;
    trophyCore.rotation.x = Math.sin(elapsed * 1.1) * 0.28;
    trophyRing1.rotation.y = -elapsed * 0.95;
    trophyRing2.rotation.z = elapsed * 1.25;
    goalPulseRings.forEach((pr, idx) => {
      const cycle = (elapsed * 0.45 + idx / goalPulseRings.length) % 1;
      pr.position.y = 0.8 + cycle * 11.0;
      const sc = 0.72 + cycle * 1.1;
      pr.scale.set(sc, sc, 1);
      (pr.material as THREE.MeshBasicMaterial).opacity = Math.sin(cycle * Math.PI) * 0.56;
    });

    // Checkpoint animations + live unlock celebration
    const accentChanged = liveAccent !== lastAccent;
    lastAccent = liveAccent;
    checkpointMetas.forEach((m) => {
      const reached = cur >= m.f;
      if (reached !== m.reached || accentChanged) {
        const justUnlocked = reached && !m.reached;
        m.reached = reached;
        if (justUnlocked) m.popTime = 1.0;
        const col = reached ? liveAccent : '#f59e0b';
        m.pinMat.color.set(col);
        m.pinMat.emissive.set(col);
        m.pinMat.emissiveIntensity = reached ? 1.15 : 0.55;
        m.haloMat.color.set(col);
        m.haloMat.opacity = reached ? 0.72 : 0.38;
        m.baseMat.color.setHex(reached ? 0x164e63 : 0x1f2f3d);
        m.pinMesh.geometry = reached ? geoReached : geoPending;
        refreshBadge(m, liveAccent);
      }
      if (m.popTime > 0) {
        m.popTime = Math.max(0, m.popTime - delta * 1.35);
        const p = 1 - m.popTime;
        m.pinMesh.scale.setScalar(1 + Math.sin(p * Math.PI) * 0.5);
        const bs = 0.6 + p * 3.6;
        m.ringBurst.scale.set(bs, bs, 1);
        m.ringBurstMat.opacity = Math.max(0, m.popTime * 0.85);
      } else {
        m.pinMesh.scale.setScalar(1);
        m.ringBurstMat.opacity = 0;
      }
      m.pinMesh.rotation.y = elapsed * (m.reached ? 2.1 : 1.4);
      m.pinMesh.position.y = 1.05 + Math.sin(elapsed * 2.1 + m.index) * 0.06;
      m.badgeSprite.position.y = 1.98 + Math.sin(elapsed * 1.6 + m.index) * 0.04;
      m.haloMesh.rotation.z = -elapsed * 1.35;
    });
  };

  return {
    group,
    frames,
    trailGeo,
    trailMat,
    asphaltMat,
    curbMat,
    skirtMat,
    railMat,
    pillarMat,
    pillarCapMat,
    neonMat,
    dashMat,
    gantryMat,
    gantryAccentMat,
    chevronGroup,
    chevrons,
    chevronMats,
    lampGroup,
    lampMetas,
    checkpointMetas,
    goalPosition,
    updateRoadTheme,
    updateRoadAnimation,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
