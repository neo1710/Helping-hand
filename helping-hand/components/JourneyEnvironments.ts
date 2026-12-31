import * as THREE from 'three';
import {
  ROADMAP_THEMES,
  isSportTheme,
  resolveRoadmapAccent,
  type RoadmapConfig,
  type RoadmapThemeId,
  type RoadmapThemePalette,
} from '@/lib/roadmapThemes';
import type { JourneyTextureSet } from './JourneyTextures';
import { ROAD_CURVE, frameAt, nearestRoadInfo } from './JourneyRoad';

function seededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function fbm2(x: number, z: number): number {
  return (
    Math.sin(x * 0.08 + 0.5) * Math.cos(z * 0.075 - 0.3) * 0.55 +
    Math.sin(x * 0.17 - z * 0.12) * 0.28 +
    Math.cos(x * 0.31 + z * 0.27) * 0.14 +
    Math.sin(x * 0.55 - z * 0.48) * 0.07
  );
}

/** Smoothly check distance from the road + clearance from start/finish plazas */
function isClearOfRoad(x: number, z: number, minClearance: number): boolean {
  const { dist } = nearestRoadInfo(x, z);
  if (dist < minClearance) return false;
  // Also keep extra room around start and finish plazas
  if (Math.hypot(x - -19, z - 12) < minClearance + 2.5) return false;
  if (Math.hypot(x - 19.6, z - -12) < minClearance + 3.8) return false;
  return true;
}

/* ────────────────────────── REUSABLE PROP BUILDERS ────────────────────────── */

function createPineTree(
  trunkMat: THREE.Material,
  foliageMat: THREE.Material,
  height = 3.6,
  snowMat?: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(height * 0.045, height * 0.07, height * 0.34, 7),
    trunkMat,
  );
  trunk.position.y = height * 0.17;
  trunk.castShadow = true;
  g.add(trunk);

  const tiers = 3;
  for (let i = 0; i < tiers; i++) {
    const f = i / (tiers - 1);
    const r = height * (0.34 - f * 0.12);
    const h = height * (0.38 - f * 0.06);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), foliageMat);
    cone.position.y = height * (0.34 + i * 0.21);
    cone.castShadow = true;
    cone.receiveShadow = true;
    g.add(cone);

    if (snowMat) {
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.84, h * 0.42, 7), snowMat);
      cap.position.y = cone.position.y + h * 0.28;
      g.add(cap);
    }
  }
  return g;
}

function createDeciduousTree(
  trunkMat: THREE.Material,
  leafMat: THREE.Material,
  leafMat2: THREE.Material,
  rng: () => number,
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11 * scale, 0.19 * scale, 1.8 * scale, 7),
    trunkMat,
  );
  trunk.position.y = 0.9 * scale;
  trunk.rotation.z = (rng() - 0.5) * 0.12;
  trunk.castShadow = true;
  g.add(trunk);

  const crown = new THREE.Group();
  crown.position.y = 2.0 * scale;
  const puffs = 4 + Math.floor(rng() * 3);
  for (let i = 0; i < puffs; i++) {
    const r = (0.65 + rng() * 0.35) * scale;
    const puff = new THREE.Mesh(
      new THREE.IcosahedronGeometry(r, 1),
      i % 2 === 0 ? leafMat : leafMat2,
    );
    const ang = (i / puffs) * Math.PI * 2;
    const dist = i === 0 ? 0 : (0.45 + rng() * 0.35) * scale;
    puff.position.set(
      Math.cos(ang) * dist,
      (i === 0 ? 0.38 : rng() * 0.32 - 0.08) * scale,
      Math.sin(ang) * dist,
    );
    puff.scale.y = 0.78 + rng() * 0.2;
    puff.castShadow = true;
    crown.add(puff);
  }
  g.add(crown);
  return g;
}

function createSakuraTree(
  trunkMat: THREE.Material,
  pink1: THREE.Material,
  pink2: THREE.Material,
  rng: () => number,
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();
  // Slightly curved dark gnarled trunk
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3((rng() - 0.5) * 0.3 * scale, 0.9 * scale, (rng() - 0.5) * 0.3 * scale),
    new THREE.Vector3((rng() - 0.5) * 0.55 * scale, 1.85 * scale, (rng() - 0.5) * 0.4 * scale),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.14 * scale, 7, false), trunkMat);
  trunk.castShadow = true;
  g.add(trunk);

  const top = curve.getPoint(1);
  // Secondary spreading branch
  const bCurve = new THREE.CatmullRomCurve3([
    curve.getPoint(0.62),
    new THREE.Vector3(top.x + 0.7 * scale, top.y - 0.1 * scale, top.z + (rng() - 0.5) * 0.4 * scale),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(bCurve, 5, 0.065 * scale, 6, false), trunkMat));

  const clusters = 6;
  for (let i = 0; i < clusters; i++) {
    const r = (0.72 + rng() * 0.42) * scale;
    const puff = new THREE.Mesh(
      new THREE.IcosahedronGeometry(r, 1),
      i % 2 === 0 ? pink1 : pink2,
    );
    const a = (i / clusters) * Math.PI * 2 + rng() * 0.4;
    const rad = i === 0 ? 0.1 : 0.78 * scale;
    puff.position.set(
      top.x + Math.cos(a) * rad,
      top.y + (i === 0 ? 0.48 : 0.1 + (rng() - 0.4) * 0.35) * scale,
      top.z + Math.sin(a) * rad,
    );
    puff.scale.set(1.2, 0.62, 1.15);
    puff.castShadow = true;
    g.add(puff);
  }
  return g;
}

function createToriiGate(vermilionMat: THREE.Material, darkMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  // Spans wide outside the road deck & high above avatar/camera
  for (const x of [-2.25, 2.25]) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.5, 10), darkMat);
    base.position.set(x, 0.25, 0);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 5.2, 10), vermilionMat);
    pillar.position.set(x, 2.75, 0);
    pillar.castShadow = true;
    g.add(base, pillar);
  }
  const nuki = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.28, 0.24), vermilionMat);
  nuki.position.set(0, 4.35, 0);
  const kasagi = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.34, 0.52), vermilionMat);
  kasagi.position.set(0, 5.28, 0);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.16, 0.64), darkMat);
  cap.position.set(0, 5.48, 0);
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, 0.14), darkMat);
  plaque.position.set(0, 4.78, 0);
  g.add(nuki, kasagi, cap, plaque);
  return g;
}

function createSaguaroCactus(mat: THREE.Material, scale = 1, rng: () => number): THREE.Group {
  const g = new THREE.Group();
  const h = (2.1 + rng() * 1.4) * scale;
  const stem = new THREE.Mesh(new THREE.CapsuleGeometry(0.18 * scale, h, 4, 8), mat);
  stem.position.y = h * 0.5 + 0.18 * scale;
  stem.castShadow = true;
  g.add(stem);

  // Left & right arms
  const addArm = (side: number, heightFrac: number) => {
    const ay = h * heightFrac;
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, ay, 0),
      new THREE.Vector3(side * 0.45 * scale, ay + 0.05 * scale, 0),
      new THREE.Vector3(side * 0.5 * scale, ay + 0.65 * scale, 0),
    ]);
    const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 8, 0.13 * scale, 6, false), mat);
    arm.castShadow = true;
    g.add(arm);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.13 * scale, 6, 5), mat);
    tip.position.set(side * 0.5 * scale, ay + 0.65 * scale, 0);
    g.add(tip);
  };
  addArm(-1, 0.42 + rng() * 0.16);
  if (rng() > 0.25) addArm(1, 0.52 + rng() * 0.2);
  return g;
}

function createCloudCluster(mat: THREE.Material, scale = 1, rng: () => number): THREE.Group {
  const g = new THREE.Group();
  const count = 4 + Math.floor(rng() * 3);
  for (let i = 0; i < count; i++) {
    const r = (1.6 + rng() * 1.2) * scale;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
    puff.position.set(
      (i - count / 2) * 1.6 * scale,
      (rng() - 0.3) * 0.6 * scale,
      (rng() - 0.5) * 1.2 * scale,
    );
    puff.scale.set(1.25, 0.62, 0.95);
    g.add(puff);
  }
  return g;
}

function createBird(mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const l = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.18), mat);
  l.position.x = -0.26;
  l.name = 'wingL';
  const r = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.18), mat);
  r.position.x = 0.26;
  r.name = 'wingR';
  g.add(l, r);
  return g;
}

/* ────────────────────────── TERRAIN BUILDER ────────────────────────── */

function buildBiomeTerrain(
  themeId: RoadmapThemeId,
  palette: RoadmapThemePalette,
): THREE.Mesh {
  const size = 132;
  const segs = 90;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cBase = new THREE.Color(palette.floorColor);
  const cAccent = new THREE.Color(palette.terrainAccent);
  const cPeak = new THREE.Color(palette.mountainColor);
  const cSnow = new THREE.Color(0xf1f5f9);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const { dist, roadY } = nearestRoadInfo(x, z);
    const rDist = Math.hypot(x, z);
    const n = fbm2(x, z);
    const edgeLift = THREE.MathUtils.smoothstep(rDist, 18, 62);
    const roadClear = THREE.MathUtils.smoothstep(dist, 3.8, 13.5);

    let y = -1.6;
    if (themeId === 'ocean') {
      // Submerged seabed rising into scenic rocky cliffs away from road
      const island = Math.max(0, n * 1.4 - 0.15) * edgeLift * 9.5;
      y = -3.8 + island * roadClear;
      tmp.copy(cBase).lerp(cAccent, THREE.MathUtils.clamp((y + 1.5) / 3.5, 0, 1));
    } else if (themeId === 'daylight') {
      // Gentle lush valley river under the bridge, rolling hills & snow-dusted distant Alps
      const valley = -1.8 + n * 1.6;
      const alps = Math.max(0, n + 0.35) * edgeLift * 14.5;
      y = valley + alps * roadClear;
      if (dist < 6.5 && roadY < 2.2) y -= (1 - dist / 6.5) * 1.4;
      tmp.copy(cBase).lerp(cAccent, THREE.MathUtils.clamp(0.4 + n * 0.6, 0, 1));
      if (y > 4.2) tmp.lerp(cPeak, THREE.MathUtils.clamp((y - 4.2) / 3.5, 0, 1));
      if (y > 7.8) tmp.lerp(cSnow, THREE.MathUtils.clamp((y - 7.8) / 2.2, 0, 1));
    } else if (themeId === 'sunset') {
      // Carved red-rock canyon floor rising into stepped desert terraces
      const base = -2.2 + Math.abs(n) * 1.3;
      const rawMesa = Math.max(0, n + 0.25) * edgeLift * 12.0 * roadClear;
      const stepped = Math.floor(rawMesa / 1.8) * 1.8 + THREE.MathUtils.clamp((rawMesa % 1.8) * 1.6, 0, 1.8);
      y = base + stepped;
      tmp.copy(cBase).lerp(cAccent, THREE.MathUtils.clamp((Math.sin(y * 1.4) + 1) * 0.5, 0, 1));
      if (y > 4.0) tmp.lerp(cPeak, 0.4);
    } else if (themeId === 'aurora') {
      // Frozen lake basin surrounded by dramatic snow-capped alpine ridges
      const peaks = Math.pow(Math.max(0, n + 0.45), 1.45) * edgeLift * 18.0 * roadClear;
      y = -2.6 + peaks;
      tmp.copy(cPeak).lerp(cSnow, THREE.MathUtils.clamp((y + 1.2) / 4.2, 0, 1));
      if (y < -1.0) tmp.copy(cBase).lerp(cPeak, 0.35);
    } else if (themeId === 'sakura') {
      // Mossy undulating shrine hills around a tranquil mirror pond
      const hills = Math.max(0, n + 0.28) * edgeLift * 10.5 * roadClear;
      y = -2.1 + hills + n * 0.7 * roadClear;
      tmp.copy(cBase).lerp(cAccent, THREE.MathUtils.clamp(0.45 + n * 0.7, 0, 1));
      if (y > 4.2) tmp.lerp(cPeak, 0.55);
    } else if (themeId === 'volcanic') {
      // Deep caldera lava gorge ringed by jagged dark basalt cliffs
      const cliffs = Math.pow(Math.max(0, n + 0.4), 1.35) * edgeLift * 15.5 * roadClear;
      y = -3.1 + cliffs;
      tmp.copy(cBase).lerp(cAccent, THREE.MathUtils.clamp((y + 2) / 5.5, 0, 1));
      if (y < -1.8) tmp.lerp(new THREE.Color(0x5c1a0d), 0.45);
    } else {
      y = -6.0;
      tmp.copy(cBase);
    }

    pos.setY(i, y);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: themeId === 'aurora' ? 0.65 : 0.92,
    metalness: 0.04,
    flatShading: true,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/* ────────────────────────── ENVIRONMENT CONTROLLER ────────────────────────── */

export interface JourneyEnvironmentHandle {
  group: THREE.Group;
  applyTheme: (cfg: RoadmapConfig, accent: string) => void;
  update: (envT: number, elapsed: number, delta: number, cfg: RoadmapConfig) => void;
  dispose: () => void;
}

interface BiomeAnimHook {
  update: (envT: number, elapsed: number, delta: number) => void;
}

export function createJourneyEnvironment(textures: JourneyTextureSet): JourneyEnvironmentHandle {
  const group = new THREE.Group();
  const disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];
  const keepGeo = <T extends THREE.BufferGeometry>(g: T) => {
    disposables.push(g);
    return g;
  };
  const keepMat = <T extends THREE.Material>(m: T) => {
    disposables.push(m);
    return m;
  };

  /* ── 1. Gradient Sky Dome Shader ── */
  const skyUniforms = {
    uZenith: { value: new THREE.Color('#020b14') },
    uHorizon: { value: new THREE.Color('#0e334a') },
    uGround: { value: new THREE.Color('#04121d') },
  };
  const skyGeo = keepGeo(new THREE.SphereGeometry(110, 32, 20));
  const skyMat = keepMat(
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          vec3 col = h >= 0.0
            ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.58))
            : mix(uHorizon, uGround, pow(clamp(-h, 0.0, 1.0), 0.65));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  /* ── 2. Celestial Disk (Sun / Moon) + Soft Atmospheric Corona ── */
  const celestialGroup = new THREE.Group();
  celestialGroup.position.set(28, 26, -68);
  const celestialMat = keepMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const celestialDisk = new THREE.Mesh(keepGeo(new THREE.SphereGeometry(5.6, 24, 18)), celestialMat);
  const celestialGlowMat = keepMat(
    new THREE.SpriteMaterial({
      map: textures.sparkSprite,
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const celestialGlow = new THREE.Sprite(celestialGlowMat);
  celestialGlow.scale.set(36, 36, 1);
  celestialGroup.add(celestialDisk, celestialGlow);
  group.add(celestialGroup);

  /* ── 3. Starfield ── */
  const starCount = 520;
  const starPos = new Float32Array(starCount * 3);
  const sRng = seededRng(4242);
  for (let i = 0; i < starCount; i++) {
    const theta = sRng() * Math.PI * 2;
    const phi = sRng() * Math.PI * 0.44 + 0.06;
    const r = 82 + sRng() * 14;
    starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
    starPos[i * 3 + 1] = Math.sin(phi) * r + 4;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
  }
  const starGeo = keepGeo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = keepMat(
    new THREE.PointsMaterial({
      color: 0xe0f2fe,
      size: 0.72,
      map: textures.sparkSprite,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const starField = new THREE.Points(starGeo, starMat);
  group.add(starField);

  /* ── 4. Sweeping Aurora Borealis Curtains ── */
  const auroraGroup = new THREE.Group();
  const auroraMats: THREE.MeshBasicMaterial[] = [];
  const makeAuroraBand = (z: number, y: number, w: number, h: number, bend: number, col: number) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-w * 0.55, y, z + bend),
      new THREE.Vector3(-w * 0.2, y + 3.5, z - bend * 0.6),
      new THREE.Vector3(w * 0.18, y + 1.0, z + bend * 0.4),
      new THREE.Vector3(w * 0.55, y + 4.0, z - bend * 0.8),
    ]);
    const pts = curve.getPoints(36);
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    pts.forEach((p, i) => {
      pos.push(p.x, p.y, p.z, p.x, p.y + h, p.z);
      const u = i / (pts.length - 1);
      uv.push(u, 0, u, 1);
      if (i < pts.length - 1) {
        const k = i * 2;
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    });
    const g = keepGeo(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const m = keepMat(
      new THREE.MeshBasicMaterial({
        map: textures.auroraMap,
        color: col,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    auroraMats.push(m);
    auroraGroup.add(new THREE.Mesh(g, m));
  };
  makeAuroraBand(-44, 11, 96, 17, 7, 0x10b981);
  makeAuroraBand(-52, 14, 108, 20, -6, 0x38bdf8);
  group.add(auroraGroup);

  /* ── 5. Subtle Reference Horizon Grid (toggleable) ── */
  const floorGrid = new THREE.GridHelper(110, 44, 0x0e7490, 0x082f42);
  floorGrid.position.y = -1.65;
  group.add(floorGrid);

  /* ── 6. Signature Biome Weather / Ambient Particles ── */
  const pCount = 180;
  const pPos = new Float32Array(pCount * 3);
  const pBaseX = new Float32Array(pCount);
  const pSpeed = new Float32Array(pCount);
  const pPhase = new Float32Array(pCount);
  const pRng = seededRng(9090);
  for (let i = 0; i < pCount; i++) {
    const px = (pRng() - 0.5) * 62;
    const py = -1.5 + pRng() * 19;
    const pz = (pRng() - 0.5) * 52;
    pPos[i * 3] = px;
    pPos[i * 3 + 1] = py;
    pPos[i * 3 + 2] = pz;
    pBaseX[i] = px;
    pSpeed[i] = 0.6 + pRng() * 1.1;
    pPhase[i] = pRng() * Math.PI * 2;
  }
  const pGeo = keepGeo(new THREE.BufferGeometry());
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = keepMat(
    new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.45,
      map: textures.sparkSprite,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const weatherParticles = new THREE.Points(pGeo, pMat);
  weatherParticles.frustumCulled = false;
  group.add(weatherParticles);

  /* ── 7. Lazy-Built Handcrafted Biome Containers (build once, instant switch!) ── */
  const biomeGroups = new Map<RoadmapThemeId, { root: THREE.Group; hooks: BiomeAnimHook[] }>();

  const buildBiome = (id: RoadmapThemeId) => {
    const palette = ROADMAP_THEMES[id];
    const root = new THREE.Group();
    const hooks: BiomeAnimHook[] = [];
    const rng = seededRng(1000 + id.length * 137 + id.charCodeAt(0) * 31);

    // Sculpted terrain for land/coastal biomes
    if (id !== 'cyberpunk' && id !== 'floating') {
      const terrain = buildBiomeTerrain(id, palette);
      root.add(terrain);
    }

    // Water / Lava / Mirror Pond plane
    if (palette.hasWater) {
      const wGeo = keepGeo(new THREE.PlaneGeometry(132, 132));
      wGeo.rotateX(-Math.PI / 2);
      const isLava = id === 'volcanic';
      const wMat = isLava
        ? keepMat(
            new THREE.MeshBasicMaterial({
              map: textures.lavaMap,
              color: 0xffffff,
            }),
          )
        : keepMat(
            new THREE.MeshStandardMaterial({
              color: palette.waterColor,
              bumpMap: textures.waterBump,
              bumpScale: id === 'ocean' ? 0.14 : 0.06,
              roughness: id === 'aurora' ? 0.16 : 0.12,
              metalness: id === 'aurora' ? 0.52 : 0.42,
              transparent: true,
              opacity: palette.waterOpacity,
            }),
          );
      const water = new THREE.Mesh(wGeo, wMat);
      water.position.y = id === 'ocean' ? -1.45 : id === 'volcanic' ? -2.25 : -1.75;
      water.receiveShadow = true;
      root.add(water);

      hooks.push({
        update: (envT) => {
          if (isLava) {
            textures.lavaMap.offset.x = envT * 0.018;
            textures.lavaMap.offset.y = Math.sin(envT * 0.2) * 0.03 + envT * 0.012;
          } else {
            textures.waterBump.offset.x = envT * 0.024;
            textures.waterBump.offset.y = envT * 0.016;
          }
        },
      });
    }

    /* ── Biome-Specific Signature Landmarks ── */
    if (id === 'ocean') {
      const rockMat = keepMat(
        new THREE.MeshStandardMaterial({ color: 0x263c48, roughness: 0.9, flatShading: true }),
      );
      const pineTrunk = keepMat(new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.95 }));
      const pineLeaf = keepMat(new THREE.MeshStandardMaterial({ color: 0x16463d, roughness: 0.85, flatShading: true }));

      // Lighthouse island perched dramatically on the far left bay
      const lhIsland = new THREE.Group();
      lhIsland.position.set(-22, -1.6, -15);
      const islandRock = new THREE.Mesh(keepGeo(new THREE.ConeGeometry(7.2, 5.2, 8)), rockMat);
      islandRock.position.y = 2.0;
      islandRock.scale.set(1.25, 0.85, 1.0);
      islandRock.receiveShadow = true;
      lhIsland.add(islandRock);

      const towerWhite = keepMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 }));
      const towerRed = keepMat(new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.55 }));
      const towerBase = new THREE.Mesh(keepGeo(new THREE.CylinderGeometry(0.95, 1.25, 3.0, 12)), towerWhite);
      towerBase.position.y = 5.4;
      const towerStripe = new THREE.Mesh(keepGeo(new THREE.CylinderGeometry(0.8, 0.95, 2.2, 12)), towerRed);
      towerStripe.position.y = 7.9;
      const towerTop = new THREE.Mesh(keepGeo(new THREE.CylinderGeometry(0.68, 0.8, 1.6, 12)), towerWhite);
      towerTop.position.y = 9.8;
      const lanternRoom = new THREE.Mesh(
        keepGeo(new THREE.CylinderGeometry(0.62, 0.62, 0.95, 12)),
        keepMat(new THREE.MeshBasicMaterial({ color: 0xfef08a })),
      );
      lanternRoom.position.y = 11.0;
      const roof = new THREE.Mesh(keepGeo(new THREE.ConeGeometry(0.82, 1.1, 12)), towerRed);
      roof.position.y = 11.9;
      lhIsland.add(towerBase, towerStripe, towerTop, lanternRoom, roof);

      // Slowly sweeping golden lighthouse beam
      const beamPivot = new THREE.Group();
      beamPivot.position.y = 11.0;
      const beamGeo = keepGeo(new THREE.ConeGeometry(2.6, 22, 16, 1, true));
      beamGeo.rotateZ(Math.PI / 2);
      beamGeo.translate(11, 0, 0);
      const beamMat = keepMat(
        new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      beamPivot.add(new THREE.Mesh(beamGeo, beamMat));
      lhIsland.add(beamPivot);
      root.add(lhIsland);

      // Coastal rocky sea stacks & pines
      for (let i = 0; i < 16; i++) {
        const x = (rng() - 0.5) * 74;
        const z = (rng() - 0.5) * 62;
        if (!isClearOfRoad(x, z, 6.2)) continue;
        if (Math.hypot(x - -22, z - -15) < 9.5) continue;
        const stackH = 1.8 + rng() * 5.2;
        const stack = new THREE.Mesh(keepGeo(new THREE.DodecahedronGeometry(1.4 + rng() * 1.9, 0)), rockMat);
        stack.position.set(x, -1.6 + stackH * 0.25, z);
        stack.scale.set(1.2, stackH * 0.48, 1.0 + rng() * 0.6);
        stack.rotation.y = rng() * Math.PI;
        root.add(stack);
        if (stackH > 3.6 && rng() > 0.35) {
          const p = createPineTree(pineTrunk, pineLeaf, 2.2 + rng() * 1.2);
          p.position.set(x, -1.2 + stackH * 0.62, z);
          root.add(p);
        }
      }

      // Bobbing glowing channel buoys
      const buoys: THREE.Group[] = [];
      for (let i = 0; i < 8; i++) {
        const u = 0.08 + (i / 8) * 0.84;
        const fr = frameAt(ROAD_CURVE, u);
        const side = i % 2 === 0 ? -1 : 1;
        const bg = new THREE.Group();
        const bp = fr.p.clone().addScaledVector(fr.right, side * (6.2 + rng() * 4.5));
        bg.position.set(bp.x, -1.35, bp.z);
        const base = new THREE.Mesh(keepGeo(new THREE.CylinderGeometry(0.28, 0.36, 0.45, 8)), towerRed);
        const light = new THREE.Mesh(
          keepGeo(new THREE.SphereGeometry(0.14, 8, 6)),
          keepMat(new THREE.MeshBasicMaterial({ color: side > 0 ? 0x38bdf8 : 0xfbbf24 })),
        );
        light.position.y = 0.72;
        const pole = new THREE.Mesh(keepGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6)), towerWhite);
        pole.position.y = 0.44;
        bg.add(base, pole, light);
        buoys.push(bg);
        root.add(bg);
      }

      // Distant gentle sailboat
      const boat = new THREE.Group();
      boat.position.set(16, -1.35, 16);
      const hull = new THREE.Mesh(keepGeo(new THREE.BoxGeometry(1.1, 0.38, 2.6)), towerWhite);
      hull.position.y = 0.1;
      const sail = new THREE.Mesh(
        keepGeo(new THREE.ConeGeometry(0.95, 2.8, 3)),
        keepMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x0ea5e9, emissiveIntensity: 0.12 })),
      );
      sail.position.set(0, 1.65, -0.1);
      sail.scale.set(0.12, 1, 1);
      boat.add(hull, sail);
      root.add(boat);

      hooks.push({
        update: (envT, elapsed) => {
          beamPivot.rotation.y = envT * 0.48;
          buoys.forEach((b, i) => {
            b.position.y = -1.35 + Math.sin(elapsed * 2.1 + i * 1.1) * 0.1;
            b.rotation.z = Math.sin(elapsed * 1.7 + i) * 0.09;
          });
          boat.position.y = -1.32 + Math.sin(elapsed * 1.4) * 0.08;
          boat.rotation.z = Math.sin(elapsed * 1.1) * 0.05;
        },
      });
    } else if (id === 'daylight') {
      const trunkMat = keepMat(new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.95 }));
      const leaf1 = keepMat(new THREE.MeshStandardMaterial({ color: 0x2f8545, roughness: 0.85, flatShading: true }));
      const leaf2 = keepMat(new THREE.MeshStandardMaterial({ color: 0x4aa350, roughness: 0.85, flatShading: true }));
      const pineMat = keepMat(new THREE.MeshStandardMaterial({ color: 0x1e5c3e, roughness: 0.85, flatShading: true }));
      const flowerColors = [0xfbbf24, 0xf472b6, 0x60a5fa, 0xf8fafc];

      // Lush mixed forests along rolling valley hills
      for (let i = 0; i < 42; i++) {
        const x = (rng() - 0.5) * 86;
        const z = (rng() - 0.5) * 74;
        if (!isClearOfRoad(x, z, 5.2)) continue;
        const distC = Math.hypot(x, z);
        const y = -1.7 + fbm2(x, z) * 1.4 + Math.max(0, fbm2(x, z) + 0.35) * THREE.MathUtils.smoothstep(distC, 18, 62) * 13.5;
        if (y > 6.5) continue;
        const tree =
          rng() > 0.45
            ? createPineTree(trunkMat, pineMat, 2.8 + rng() * 2.2)
            : createDeciduousTree(trunkMat, leaf1, leaf2, rng, 0.85 + rng() * 0.55);
        tree.position.set(x, y - 0.15, z);
        root.add(tree);
      }

      // Cheerful roadside wildflower tufts
      for (let i = 0; i < 36; i++) {
        const u = 0.06 + rng() * 0.86;
        const fr = frameAt(ROAD_CURVE, u);
        const side = rng() > 0.5 ? 1 : -1;
        const fp = fr.p.clone().addScaledVector(fr.right, side * (4.0 + rng() * 5.0));
        const col = flowerColors[Math.floor(rng() * flowerColors.length)];
        const fl = new THREE.Mesh(
          keepGeo(new THREE.DodecahedronGeometry(0.18 + rng() * 0.1, 0)),
          keepMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.7 })),
        );
        fl.position.set(fp.x, -1.55 + rng() * 0.25, fp.z);
        root.add(fl);
      }

      // Fluffy drifting clouds & gliding birds
      const cloudMat = keepMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }));
      const clouds: THREE.Group[] = [];
      for (let i = 0; i < 10; i++) {
        const c = createCloudCluster(cloudMat, 0.9 + rng() * 0.9, rng);
        c.position.set((rng() - 0.5) * 90, 14 + rng() * 9, -15 - rng() * 42);
        clouds.push(c);
        root.add(c);
      }

      const birdMat = keepMat(new THREE.MeshBasicMaterial({ color: 0x334155 }));
      const birds: THREE.Group[] = [];
      for (let i = 0; i < 7; i++) {
        const b = createBird(birdMat);
        b.position.set((rng() - 0.5) * 28, 8.5 + rng() * 5, (rng() - 0.5) * 24);
        birds.push(b);
        root.add(b);
      }

      hooks.push({
        update: (envT, elapsed) => {
          clouds.forEach((c, i) => {
            c.position.x += Math.sin(envT * 0.08 + i) * 0.008 + 0.008;
            if (c.position.x > 52) c.position.x = -52;
          });
          birds.forEach((b, i) => {
            const ang = elapsed * 0.35 + i * 0.95;
            b.position.x = Math.cos(ang) * (12 + (i % 3) * 5);
            b.position.z = Math.sin(ang) * (10 + (i % 2) * 5) - 6;
            b.rotation.y = -ang;
            const flap = Math.sin(elapsed * 6.5 + i * 2) * 0.42;
            const wl = b.getObjectByName('wingL');
            const wr = b.getObjectByName('wingR');
            if (wl && wr) {
              wl.rotation.z = flap;
              wr.rotation.z = -flap;
            }
          });
        },
      });
    } else if (id === 'sunset') {
      const mesaMat1 = keepMat(new THREE.MeshStandardMaterial({ color: 0xa84327, roughness: 0.92, flatShading: true }));
      const mesaMat2 = keepMat(new THREE.MeshStandardMaterial({ color: 0x802e1f, roughness: 0.94, flatShading: true }));
      const cactusMat = keepMat(new THREE.MeshStandardMaterial({ color: 0x3b6e3f, roughness: 0.85 }));

      // Layered iconic flat-top red-rock mesas & sandstone buttes
      [
        [-24, -18, 9.0, 12.0],
        [24, -22, 10.5, 14.0],
        [-30, 8, 8.0, 9.5],
        [28, 12, 7.5, 8.8],
        [2, -32, 12.0, 15.0],
      ].forEach(([mx, mz, rad, h], idx) => {
        const mg = new THREE.Group();
        mg.position.set(mx, -2.2, mz);
        const t1 = new THREE.Mesh(
          keepGeo(new THREE.CylinderGeometry(rad * 0.78, rad, h * 0.45, 7)),
          idx % 2 === 0 ? mesaMat1 : mesaMat2,
        );
        t1.position.y = h * 0.22;
        const t2 = new THREE.Mesh(
          keepGeo(new THREE.CylinderGeometry(rad * 0.56, rad * 0.72, h * 0.38, 7)),
          idx % 2 === 0 ? mesaMat2 : mesaMat1,
        );
        t2.position.y = h * 0.62;
        const t3 = new THREE.Mesh(
          keepGeo(new THREE.CylinderGeometry(rad * 0.42, rad * 0.5, h * 0.24, 7)),
          mesaMat1,
        );
        t3.position.y = h * 0.9;
        mg.rotation.y = idx * 0.9;
        mg.add(t1, t2, t3);
        root.add(mg);
      });

      // Multi-armed saguaro cacti & desert boulders
      for (let i = 0; i < 24; i++) {
        const x = (rng() - 0.5) * 68;
        const z = (rng() - 0.5) * 58;
        if (!isClearOfRoad(x, z, 5.2)) continue;
        const c = createSaguaroCactus(cactusMat, 0.75 + rng() * 0.55, rng);
        c.position.set(x, -1.75, z);
        root.add(c);
      }
      for (let i = 0; i < 18; i++) {
        const x = (rng() - 0.5) * 64;
        const z = (rng() - 0.5) * 54;
        if (!isClearOfRoad(x, z, 4.8)) continue;
        const rock = new THREE.Mesh(
          keepGeo(new THREE.DodecahedronGeometry(0.9 + rng() * 1.4, 0)),
          mesaMat2,
        );
        rock.position.set(x, -1.65, z);
        rock.scale.set(1.3, 0.75, 1.0);
        rock.rotation.y = rng() * Math.PI;
        root.add(rock);
      }
    } else if (id === 'aurora') {
      const rockMat = keepMat(new THREE.MeshStandardMaterial({ color: 0x334e63, roughness: 0.85, flatShading: true }));
      const snowMat = keepMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65, flatShading: true }));
      const trunkMat = keepMat(new THREE.MeshStandardMaterial({ color: 0x3a2c24, roughness: 0.95 }));
      const spruceMat = keepMat(new THREE.MeshStandardMaterial({ color: 0x1a4647, roughness: 0.85, flatShading: true }));
      const iceMat = keepMat(
        new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.14, metalness: 0.2, transparent: true, opacity: 0.86 }),
      );

      // Towering jagged alpine peaks with distinct bright snow caps
      [
        [-28, -24, 11, 20],
        [-10, -34, 14, 24],
        [12, -32, 12, 22],
        [30, -20, 11, 18],
        [-32, 4, 10, 15],
        [32, 10, 9, 14],
      ].forEach(([px, pz, rad, h], idx) => {
        const pg = new THREE.Group();
        pg.position.set(px, -2.5, pz);
        const body = new THREE.Mesh(keepGeo(new THREE.ConeGeometry(rad, h, 6)), rockMat);
        body.position.y = h * 0.5;
        const cap = new THREE.Mesh(keepGeo(new THREE.ConeGeometry(rad * 0.44, h * 0.44, 6)), snowMat);
        cap.position.y = h * 0.78;
        pg.rotation.y = idx * 1.1;
        pg.add(body, cap);
        root.add(pg);
      });

      // Snow-laden evergreen spruces framing the valley
      for (let i = 0; i < 34; i++) {
        const x = (rng() - 0.5) * 74;
        const z = (rng() - 0.5) * 62;
        if (!isClearOfRoad(x, z, 5.2)) continue;
        const sp = createPineTree(trunkMat, spruceMat, 2.8 + rng() * 2.2, snowMat);
        sp.position.set(x, -1.75, z);
        root.add(sp);
      }

      // Drifting glacier ice floes in the frozen lake below the bridge
      const floes: THREE.Mesh[] = [];
      for (let i = 0; i < 14; i++) {
        const x = (rng() - 0.5) * 52;
        const z = (rng() - 0.5) * 40;
        const floe = new THREE.Mesh(
          keepGeo(new THREE.CylinderGeometry(1.1 + rng() * 1.8, 1.3 + rng() * 1.8, 0.28, 6)),
          iceMat,
        );
        floe.position.set(x, -1.68, z);
        floe.rotation.y = rng() * Math.PI;
        floes.push(floe);
        root.add(floe);
      }
      hooks.push({
        update: (_, elapsed) => {
          floes.forEach((fl, i) => {
            fl.position.y = -1.68 + Math.sin(elapsed * 0.8 + i) * 0.045;
          });
        },
      });
    } else if (id === 'sakura') {
      const trunkMat = keepMat(new THREE.MeshStandardMaterial({ color: 0x3b262a, roughness: 0.92 }));
      const pink1 = keepMat(new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.82, flatShading: true }));
      const pink2 = keepMat(new THREE.MeshStandardMaterial({ color: 0xfce7f3, roughness: 0.8, flatShading: true }));
      const vermilion = keepMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.48 }));
      const darkWood = keepMat(new THREE.MeshStandardMaterial({ color: 0x1e1824, roughness: 0.65 }));

      // Iconic vermilion Torii gates framing the journey path itself!
      [0.24, 0.62].forEach((u) => {
        const fr = frameAt(ROAD_CURVE, u);
        const torii = createToriiGate(vermilion, darkWood);
        torii.position.copy(fr.p);
        torii.rotation.y = Math.atan2(fr.tangent.x, fr.tangent.z);
        root.add(torii);
      });

      // Lush flowering sakura trees around the shrine valley
      for (let i = 0; i < 30; i++) {
        const x = (rng() - 0.5) * 72;
        const z = (rng() - 0.5) * 60;
        if (!isClearOfRoad(x, z, 5.4)) continue;
        const t = createSakuraTree(trunkMat, pink1, pink2, rng, 0.9 + rng() * 0.65);
        t.position.set(x, -1.8, z);
        root.add(t);
      }

      // Distant multi-tier Japanese Pagoda silhouette on the far hillside
      const pagoda = new THREE.Group();
      pagoda.position.set(-19, -0.5, -24);
      const wallMat = keepMat(new THREE.MeshStandardMaterial({ color: 0x4a1d28, roughness: 0.72 }));
      const roofMat = keepMat(new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.55 }));
      for (let t = 0; t < 4; t++) {
        const s = 1 - t * 0.16;
        const body = new THREE.Mesh(keepGeo(new THREE.BoxGeometry(3.4 * s, 2.0, 3.4 * s)), wallMat);
        body.position.y = t * 2.5 + 1.0;
        const roof = new THREE.Mesh(keepGeo(new THREE.ConeGeometry(3.6 * s, 1.15, 4)), roofMat);
        roof.position.y = t * 2.5 + 2.35;
        roof.rotation.y = Math.PI / 4;
        pagoda.add(body, roof);
      }
      const spire = new THREE.Mesh(
        keepGeo(new THREE.CylinderGeometry(0.06, 0.14, 3.2, 8)),
        keepMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 })),
      );
      spire.position.y = 12.2;
      pagoda.add(spire);
      root.add(pagoda);
    } else if (id === 'volcanic') {
      const basaltMat = keepMat(new THREE.MeshStandardMaterial({ color: 0x1f1716, roughness: 0.9, flatShading: true }));
      const emberMat = keepMat(
        new THREE.MeshBasicMaterial({ color: 0xff5a00, transparent: true, opacity: 0.85 }),
      );
      const smokeMat = keepMat(
        new THREE.SpriteMaterial({
          map: textures.cloudSprite,
          color: 0x573329,
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
        }),
      );

      // Dramatic jagged obsidian basalt spires
      for (let i = 0; i < 24; i++) {
        const x = (rng() - 0.5) * 76;
        const z = (rng() - 0.5) * 64;
        if (!isClearOfRoad(x, z, 5.5)) continue;
        const h = 4 + rng() * 14;
        const spire = new THREE.Mesh(keepGeo(new THREE.ConeGeometry(1.4 + rng() * 2.4, h, 5)), basaltMat);
        spire.position.set(x, -2.8 + h * 0.45, z);
        spire.rotation.set((rng() - 0.5) * 0.18, rng() * Math.PI, (rng() - 0.5) * 0.18);
        root.add(spire);

        // Glowing ember veins on tall rocks
        if (h > 9) {
          const glow = new THREE.Mesh(keepGeo(new THREE.SphereGeometry(0.45, 6, 5)), emberMat);
          glow.position.set(x, -1.9, z);
          root.add(glow);
        }
      }

      // Steaming fumarole smoke plumes rising lazily
      const smokeSprites: THREE.Sprite[] = [];
      for (let i = 0; i < 10; i++) {
        const sp = new THREE.Sprite(smokeMat.clone());
        sp.position.set((rng() - 0.5) * 44, rng() * 6, -12 + (rng() - 0.5) * 26);
        sp.scale.set(5.5, 5.5, 1);
        smokeSprites.push(sp);
        root.add(sp);
      }
      hooks.push({
        update: (envT) => {
          smokeSprites.forEach((sp, i) => {
            const cyc = (envT * 0.16 + i * 0.27) % 1;
            sp.position.y = -1.2 + cyc * 12;
            const sc = 3.2 + cyc * 6.5;
            sp.scale.set(sc, sc, 1);
            sp.material.opacity = Math.sin(cyc * Math.PI) * 0.26;
          });
        },
      });
    } else if (id === 'cyberpunk') {
      // Wet reflective city floor
      const floor = new THREE.Mesh(
        keepGeo(new THREE.PlaneGeometry(140, 140)),
        keepMat(
          new THREE.MeshStandardMaterial({
            color: 0x09071a,
            roughness: 0.22,
            metalness: 0.78,
          }),
        ),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -8.5;
      root.add(floor);

      // Towering procedural skyscrapers with glowing lit-window textures
      const towerMat = keepMat(
        new THREE.MeshStandardMaterial({
          map: textures.buildingMap,
          emissive: 0xffffff,
          emissiveMap: textures.buildingEmissive,
          emissiveIntensity: 0.95,
          roughness: 0.28,
          metalness: 0.72,
        }),
      );
      const roofLightMat = keepMat(new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
      const roofLights: THREE.Mesh[] = [];

      for (let i = 0; i < 48; i++) {
        const x = (rng() - 0.5) * 92;
        const z = (rng() - 0.5) * 78;
        if (!isClearOfRoad(x, z, 6.2)) continue;
        const w = 3.2 + rng() * 4.4;
        const d = 3.2 + rng() * 4.4;
        const h = 10 + rng() * 28;
        const b = new THREE.Mesh(keepGeo(new THREE.BoxGeometry(w, h, d)), towerMat);
        b.position.set(x, -8.5 + h * 0.5, z);
        root.add(b);

        if (h > 20) {
          const ant = new THREE.Mesh(
            keepGeo(new THREE.CylinderGeometry(0.06, 0.1, 3.8, 6)),
            keepMat(new THREE.MeshBasicMaterial({ color: 0x64748b })),
          );
          ant.position.set(x, -8.5 + h + 1.9, z);
          const blink = new THREE.Mesh(keepGeo(new THREE.SphereGeometry(0.18, 6, 6)), roofLightMat);
          blink.position.set(x, -8.5 + h + 3.8, z);
          roofLights.push(blink);
          root.add(ant, blink);
        }
      }

      // Cruising aerial light-traffic streaks far below the skyway
      const traffic: { mesh: THREE.Mesh; speed: number; dir: number }[] = [];
      for (let i = 0; i < 20; i++) {
        const col = i % 2 === 0 ? 0x22d3ee : 0xe879f9;
        const streak = new THREE.Mesh(
          keepGeo(new THREE.BoxGeometry(2.8 + rng() * 2.2, 0.1, 0.16)),
          keepMat(new THREE.MeshBasicMaterial({ color: col })),
        );
        const dir = i % 2 === 0 ? 1 : -1;
        streak.position.set((rng() - 0.5) * 80, -6.2 + rng() * 5.2, -24 + rng() * 48);
        traffic.push({ mesh: streak, speed: 12 + rng() * 16, dir });
        root.add(streak);
      }

      hooks.push({
        update: (envT, elapsed, delta) => {
          traffic.forEach((t) => {
            t.mesh.position.x += t.speed * t.dir * delta;
            if (t.mesh.position.x > 52) t.mesh.position.x = -52;
            if (t.mesh.position.x < -52) t.mesh.position.x = 52;
          });
          const pulse = Math.sin(envT * 4) > 0.25 ? 1 : 0.2;
          roofLightMat.color.setHex(pulse > 0.5 ? 0xf43f5e : 0x450a1a);
          void elapsed;
        },
      });
    } else if (id === 'floating') {
      const rockMat = keepMat(new THREE.MeshStandardMaterial({ color: 0x7c8696, roughness: 0.9, flatShading: true }));
      const grassMat = keepMat(new THREE.MeshStandardMaterial({ color: 0x5ab868, roughness: 0.85, flatShading: true }));
      const trunkMat = keepMat(new THREE.MeshStandardMaterial({ color: 0x6b472d, roughness: 0.9 }));
      const leaf1 = keepMat(new THREE.MeshStandardMaterial({ color: 0x3b9e5c, roughness: 0.82, flatShading: true }));
      const leaf2 = keepMat(new THREE.MeshStandardMaterial({ color: 0x74d17a, roughness: 0.82, flatShading: true }));
      const cloudMat = keepMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }));
      const fallMat = keepMat(
        new THREE.MeshBasicMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.62,
          side: THREE.DoubleSide,
        }),
      );

      // Rolling cloud sea far below the sky bridge
      for (let i = 0; i < 28; i++) {
        const c = createCloudCluster(cloudMat, 1.4 + rng() * 1.3, rng);
        c.position.set((rng() - 0.5) * 98, -7.8 + (rng() - 0.5) * 2.2, (rng() - 0.5) * 82);
        root.add(c);
      }

      // Floating terraced sky-islands with waterfalls & mini trees!
      const islands: { g: THREE.Group; baseY: number; phase: number }[] = [];
      const islandSpots: [number, number, number, number][] = [
        [-14, 1.2, -11, 4.2],
        [16, 2.8, -19, 4.8],
        [-22, 3.6, 2, 3.8],
        [20, 0.5, 9, 4.0],
        [-2, -0.4, -18, 5.2],
        [6, 4.6, 15, 3.6],
      ];
      islandSpots.forEach(([ix, iy, iz, rad], idx) => {
        const ig = new THREE.Group();
        ig.position.set(ix, iy, iz);
        const belly = new THREE.Mesh(keepGeo(new THREE.ConeGeometry(rad, rad * 1.5, 7)), rockMat);
        belly.rotation.x = Math.PI;
        belly.position.y = -rad * 0.72;
        const cap = new THREE.Mesh(keepGeo(new THREE.CylinderGeometry(rad * 1.02, rad * 0.92, 0.75, 7)), grassMat);
        cap.position.y = 0.28;
        ig.add(belly, cap);

        const tree = createDeciduousTree(trunkMat, leaf1, leaf2, rng, 0.8 + rng() * 0.45);
        tree.position.set(rad * 0.2, 0.55, -rad * 0.15);
        ig.add(tree);

        // Shimmering waterfall ribbon spilling off alternating sky-islands
        if (idx % 2 === 0) {
          const wf = new THREE.Mesh(keepGeo(new THREE.PlaneGeometry(1.1, 12.0)), fallMat);
          wf.position.set(rad * 0.65, -5.6, rad * 0.45);
          ig.add(wf);
        }

        // Spinning crystal vane on sanctuary islands
        if (idx === 1 || idx === 4) {
          const crystal = new THREE.Mesh(
            keepGeo(new THREE.OctahedronGeometry(0.95, 0)),
            keepMat(
              new THREE.MeshStandardMaterial({
                color: 0x38bdf8,
                emissive: 0x0ea5e9,
                emissiveIntensity: 0.75,
                roughness: 0.12,
                metalness: 0.5,
              }),
            ),
          );
          crystal.position.y = 2.6;
          crystal.name = 'floatingCrystal';
          ig.add(crystal);
        }

        islands.push({ g: ig, baseY: iy, phase: idx * 1.3 });
        root.add(ig);
      });

      hooks.push({
        update: (_, elapsed) => {
          islands.forEach((isl) => {
            isl.g.position.y = isl.baseY + Math.sin(elapsed * 0.75 + isl.phase) * 0.55;
            const c = isl.g.getObjectByName('floatingCrystal');
            if (c) c.rotation.y = elapsed * 1.4 + isl.phase;
          });
        },
      });
    }

    return { root, hooks };
  };

  let activeBiome: { id: RoadmapThemeId; root: THREE.Group; hooks: BiomeAnimHook[] } | null = null;

  const ensureBiome = (id: RoadmapThemeId) => {
    if (isSportTheme(id)) {
      if (activeBiome) activeBiome.root.visible = false;
      activeBiome = null;
      return;
    }
    let entry = biomeGroups.get(id);
    if (!entry) {
      entry = buildBiome(id);
      biomeGroups.set(id, entry);
      group.add(entry.root);
    }
    biomeGroups.forEach((val, key) => {
      val.root.visible = key === id;
    });
    activeBiome = { id, ...entry };
  };

  const applyTheme = (cfg: RoadmapConfig, accent: string) => {
    const palette = ROADMAP_THEMES[cfg.theme] || ROADMAP_THEMES.ocean;
    ensureBiome(cfg.theme);

    skyUniforms.uZenith.value.set(palette.skyZenith);
    skyUniforms.uHorizon.value.set(palette.skyHorizon);
    skyUniforms.uGround.value.set(palette.skyGround);

    celestialGroup.visible = palette.celestial !== 'none';
    celestialMat.color.set(palette.celestialColor);
    celestialGlowMat.color.set(palette.celestialGlow);
    celestialGroup.position.set(
      palette.isLight ? -24 : 28,
      palette.isLight ? 30 : 25,
      -68,
    );

    const richFx = cfg.envEffect === 'aurora';
    const anyParticles = cfg.envEffect === 'aurora' || cfg.envEffect === 'fireflies';
    const showStars = cfg.envEffect !== 'none' && !palette.isLight;

    starField.visible = showStars;
    starMat.color.setHex(palette.starColor);

    auroraGroup.visible = richFx && (cfg.theme === 'aurora' || cfg.theme === 'ocean' || cfg.theme === 'cyberpunk');
    auroraMats[0].color.setHex(palette.auroraPrimary);
    auroraMats[1].color.setHex(palette.auroraSecondary);

    // Biome-specific weather sprite & color
    weatherParticles.visible = anyParticles;
    pMat.color.setHex(cfg.theme === 'cyberpunk' ? 0x67e8f9 : palette.particleColor);
    if (palette.particleType === 'petals') {
      pMat.map = textures.petalSprite;
      pMat.size = 0.62;
      pMat.blending = THREE.NormalBlending;
      pMat.opacity = 0.92;
    } else if (palette.particleType === 'snow') {
      pMat.map = textures.snowSprite;
      pMat.size = 0.36;
      pMat.blending = THREE.NormalBlending;
      pMat.opacity = 0.85;
    } else if (palette.particleType === 'rain') {
      pMat.map = textures.sparkSprite;
      pMat.size = 0.24;
      pMat.blending = THREE.AdditiveBlending;
      pMat.opacity = 0.65;
    } else {
      pMat.map = textures.sparkSprite;
      pMat.size = palette.particleType === 'embers' ? 0.38 : 0.42;
      pMat.blending = THREE.AdditiveBlending;
      pMat.opacity = 0.72;
    }
    pMat.needsUpdate = true;

    // Grid visibility (subtle in natural worlds, crisp in cyber/ocean)
    floorGrid.visible = cfg.showGrid && !isSportTheme(cfg.theme);
    floorGrid.position.y = cfg.theme === 'cyberpunk' ? -8.42 : cfg.theme === 'floating' ? -5.0 : -1.55;
    const gm = Array.isArray(floorGrid.material) ? floorGrid.material : [floorGrid.material];
    gm.forEach((m, i) => {
      if ('color' in m && m.color instanceof THREE.Color) {
        m.color.setHex(i === 0 ? palette.gridPrimary : palette.gridSecondary);
      }
      m.transparent = true;
      m.opacity = cfg.theme === 'cyberpunk' ? 0.42 : palette.isLight ? 0.16 : 0.22;
    });

    void accent;
    void resolveRoadmapAccent;
  };

  const update = (envT: number, elapsed: number, delta: number, cfg: RoadmapConfig) => {
    const palette = ROADMAP_THEMES[cfg.theme] || ROADMAP_THEMES.ocean;

    // Stars gentle celestial drift
    starField.rotation.y = envT * 0.006;

    // Aurora curtains shimmer smoothly
    if (auroraGroup.visible) {
      auroraMats[0].opacity = 0.34 + Math.sin(envT * 0.7) * 0.11;
      auroraMats[1].opacity = 0.28 + Math.cos(envT * 0.55) * 0.1;
      auroraGroup.position.y = Math.sin(envT * 0.32) * 1.1;
    }

    // Active biome weather particles (falling snow/petals/rain vs rising embers vs floating dust/mist)
    if (weatherParticles.visible) {
      const attr = pGeo.attributes.position as THREE.BufferAttribute;
      const pt = palette.particleType;
      for (let i = 0; i < pCount; i++) {
        let x = attr.getX(i);
        let y = attr.getY(i);
        if (pt === 'snow' || pt === 'petals') {
          y -= delta * pSpeed[i] * (pt === 'petals' ? 1.15 : 1.55);
          x = pBaseX[i] + Math.sin(envT * (pt === 'petals' ? 1.4 : 0.8) + pPhase[i]) * (pt === 'petals' ? 2.2 : 0.9);
          if (y < -2.2) y = 16.5;
        } else if (pt === 'rain') {
          y -= delta * pSpeed[i] * 14.0;
          if (y < -5.5) y = 18.0;
        } else if (pt === 'embers') {
          y += delta * pSpeed[i] * 1.9;
          x = pBaseX[i] + Math.sin(envT * 2.0 + pPhase[i]) * 0.8;
          if (y > 14.5) y = -2.0;
        } else {
          y += Math.sin(envT * 0.85 + pPhase[i]) * delta * 0.35;
        }
        attr.setX(i, x);
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }

    // Run biome-specific animations (lighthouse sweep, waves, lava flow, birds, floating islands, traffic!)
    if (activeBiome) {
      for (const h of activeBiome.hooks) h.update(envT, elapsed, delta);
    }
  };

  return {
    group,
    applyTheme,
    update,
    dispose: () => {
      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
          if (obj.geometry && !disposedGeos.has(obj.geometry)) {
            disposedGeos.add(obj.geometry);
            obj.geometry.dispose();
          }
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m && !disposedMats.has(m)) {
              disposedMats.add(m);
              m.dispose();
            }
          });
        } else if (obj instanceof THREE.Sprite && obj.material && !disposedMats.has(obj.material)) {
          disposedMats.add(obj.material);
          obj.material.dispose();
        }
      });
      disposables.forEach((d) => {
        if (d instanceof THREE.BufferGeometry && !disposedGeos.has(d)) d.dispose();
        if (d instanceof THREE.Material && !disposedMats.has(d)) d.dispose();
      });
    },
  };
}
