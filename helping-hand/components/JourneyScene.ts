import * as THREE from 'three';
import type { AvatarConfig } from './Avatar';
import {
  buildAvatar,
  animateAvatarParts,
  disposeObject,
  PEDESTAL_TOP_Y,
  type AvatarParts,
} from './Avatar3DModel';
import {
  ROADMAP_SPEEDS,
  isSportTheme,
  ROADMAP_THEMES,
  resolveRoadmapAccent,
  type RoadmapConfig,
} from '@/lib/roadmapThemes';
import { createJourneyTextures } from './JourneyTextures';
import {
  ROAD_CURVE,
  CURB_H,
  buildJourneyRoad,
  mapT,
  type Checkpoint3DMeta,
} from './JourneyRoad';
import { createJourneyEnvironment } from './JourneyEnvironments';
import { buildSportsCourse, courseFraction } from './JourneySports';

export type JourneyCameraMode = 'follow' | 'overview' | 'side' | 'finish' | 'inspect' | 'free';
export type JourneyQuality = 'auto' | 'low' | 'medium' | 'high';

export interface JourneySceneOptions {
  progress: number;
  target: number;
  unit: string;
  numCheckpoints: number;
  avatarConfig: AvatarConfig;
  roadmapConfig: RoadmapConfig;
  quality: JourneyQuality;
  autoRotate: boolean;
  getReward: (index: number) => string;
  onSelectCheckpoint?: (info: {
    index: number;
    value: number;
    reward: string;
    reached: boolean;
  }) => void;
  onModeChange?: (mode: JourneyCameraMode) => void;
  onPreviewChange?: (playing: boolean) => void;
}

const AVATAR_SCALE = 0.62;
// Bottom of shoes rests exactly at local y = PEDESTAL_TOP_Y (-1.9) in AvatarMotion.ts
const AVATAR_GROUND_Y = -PEDESTAL_TOP_Y * AVATAR_SCALE;

function buildSkyEnvTexture(
  renderer: THREE.WebGLRenderer,
  topHex: string,
  midHex: string,
  botHex: string,
): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  const envGeo = new THREE.SphereGeometry(20, 16, 12);
  const envMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uTop: { value: new THREE.Color(topHex) },
      uMid: { value: new THREE.Color(midHex) },
      uBot: { value: new THREE.Color(botHex) },
    },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uBot; varying vec3 vP;
      void main() {
        vec3 c = vP.y >= 0.0 ? mix(uMid, uTop, pow(vP.y, 0.7)) : mix(uMid, uBot, pow(-vP.y, 0.7));
        float sun = pow(max(0.0, dot(vP, normalize(vec3(0.4, 0.55, -0.7)))), 14.0);
        c += vec3(1.0, 0.96, 0.88) * sun * 0.65;
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(envGeo, envMat));
  const rt = pmrem.fromScene(envScene, 0.04);
  envGeo.dispose();
  envMat.dispose();
  pmrem.dispose();
  return rt;
}

export interface JourneySceneController {
  updateOptions: (next: Partial<JourneySceneOptions>) => void;
  setMode: (mode: JourneyCameraMode) => void;
  zoomBy: (delta: number) => void;
  orbitBy: (dx: number, dy: number) => void;
  inspectCheckpoint: (index: number) => void;
  triggerCelebration: () => void;
  resetView: () => void;
  getCheckpoints: () => Pick<Checkpoint3DMeta, 'index' | 'f' | 'value' | 'position' | 'meshGroup' | 'reached'>[];
  setPreview: (playing: boolean) => void;
  dispose: () => void;
}

export function startJourneyScene(
  container: HTMLDivElement,
  initial: JourneySceneOptions,
  onContextError: () => void,
): JourneySceneController {
  const width = container.clientWidth || 800;
  const height = container.clientHeight || 480;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch {
    onContextError();
    throw new Error('WebGL unavailable');
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = initial.quality !== 'low';
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setSize(width, height);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(0x0b2638, 0.0085);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.15, 220);

  /* ── Lights ── */
  const hemiLight = new THREE.HemisphereLight(0x3b82a8, 0x0c2430, 1.15);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff4e6, 2.3);
  sunLight.position.set(18, 30, 18);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 90;
  const d = 28;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0008;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.4);
  rimLight.position.set(-22, 14, -20);
  scene.add(rimLight);

  const avatarLight = new THREE.PointLight(0x38bdf8, 2.2, 9);
  scene.add(avatarLight);

  /* ── Shared Assets ── */
  const textures = createJourneyTextures(renderer.capabilities.getMaxAnisotropy());
  const environment = createJourneyEnvironment(textures);
  scene.add(environment.group);

  let targetFrac = Math.min(1, Math.max(0, initial.progress / 100));
  let currentFrac = courseFraction(initial.roadmapConfig.theme, targetFrac);
  let lastThemeId = '';
  let lastEnvTex: THREE.WebGLRenderTarget | null = null;

  const initialAccent = resolveRoadmapAccent(initial.roadmapConfig, initial.avatarConfig.tone);
  let road: ReturnType<typeof buildJourneyRoad> | undefined;
  let sport: ReturnType<typeof buildSportsCourse> | undefined;
  const getCheckpoints = () => sport?.checkpoints ?? road?.checkpointMetas ?? [];

  /* ── Avatar ── */
  const avatarRoot = new THREE.Group();
  scene.add(avatarRoot);

  let opts = { ...initial };
  let avatarKey = JSON.stringify(initial.avatarConfig);
  let avatarParts: AvatarParts = buildAvatar(initial.avatarConfig, {
    withPedestal: false,
    withHoverRing: true,
    withAura: true,
  });
  avatarParts.root.scale.setScalar(AVATAR_SCALE);
  avatarRoot.add(avatarParts.root);

  // Soft grounded contact shadow beneath avatar shoes
  const footShadowMat = new THREE.MeshBasicMaterial({
    map: textures.sparkSprite,
    color: 0x050e17,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const footShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), footShadowMat);
  footShadow.rotation.x = -Math.PI / 2;
  scene.add(footShadow);

  const groundAuraMat = new THREE.MeshBasicMaterial({
    map: textures.sparkSprite,
    color: initialAccent,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const groundAura = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), groundAuraMat);
  groundAura.rotation.x = -Math.PI / 2;
  scene.add(groundAura);

  /* ── Celebration Sparkles, Shockwave & Wake Trail ── */
  const cheerRingMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cheerRing = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.78, 48), cheerRingMat);
  cheerRing.rotation.x = -Math.PI / 2;
  scene.add(cheerRing);

  const sparkCount = 110;
  const sparkGeo = new THREE.BufferGeometry();
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkVel: THREE.Vector3[] = [];
  for (let i = 0; i < sparkCount; i++) {
    sparkVel.push(
      new THREE.Vector3(
        (Math.random() - 0.5) * 4.8,
        2.2 + Math.random() * 5.4,
        (Math.random() - 0.5) * 4.8,
      ),
    );
  }
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({
    color: 0xfde047,
    size: 0.46,
    map: textures.sparkSprite,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparkles = new THREE.Points(sparkGeo, sparkMat);
  sparkles.frustumCulled = false;
  scene.add(sparkles);

  const wakeCount = 36;
  const wakeGeo = new THREE.BufferGeometry();
  const wakePos = new Float32Array(wakeCount * 3);
  const wakeLife = new Float32Array(wakeCount);
  wakeGeo.setAttribute('position', new THREE.BufferAttribute(wakePos, 3));
  const wakeMat = new THREE.PointsMaterial({
    color: initialAccent,
    size: 0.32,
    map: textures.sparkSprite,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const wakePoints = new THREE.Points(wakeGeo, wakeMat);
  wakePoints.frustumCulled = false;
  scene.add(wakePoints);
  let wakeCursor = 0;

  /* ── Apply Live Theme & PMREM Environment ── */
  const applyConfig = () => {
    const cfg = opts.roadmapConfig;
    const palette = ROADMAP_THEMES[cfg.theme] || ROADMAP_THEMES.ocean;
    const accent = resolveRoadmapAccent(cfg, opts.avatarConfig.tone);

    renderer.setClearColor(palette.bgHex, 1);
    fog.color.setHex(palette.fogColor);
    fog.density = palette.fogDensity;

    sunLight.color.setHex(palette.sunColor);
    sunLight.intensity = palette.sunIntensity;
    hemiLight.color.setHex(palette.hemiSky);
    hemiLight.groundColor.setHex(palette.hemiGround);
    hemiLight.intensity = palette.hemiIntensity;
    rimLight.color.set(accent);
    avatarLight.color.set(accent);
    groundAuraMat.color.set(accent);
    wakeMat.color.set(accent);

    if (lastThemeId !== cfg.theme) {
      lastThemeId = cfg.theme;
      const nextEnv = buildSkyEnvTexture(
        renderer,
        palette.skyZenith,
        palette.skyHorizon,
        palette.skyGround,
      );
      scene.environment = nextEnv.texture;
      lastEnvTex?.dispose();
      lastEnvTex = nextEnv;
      if (sport) {
        scene.remove(sport.group);
        sport.dispose();
        sport = undefined;
      }
      if (isSportTheme(cfg.theme)) {
        sport = buildSportsCourse(cfg.theme, renderer.capabilities.getMaxAnisotropy(),
          opts.numCheckpoints, opts.target, opts.unit, accent);
        scene.add(sport.group);
      } else if (!road) {
        road = buildJourneyRoad(textures, {
          target: opts.target, unit: opts.unit, numCheckpoints: opts.numCheckpoints,
          initialFraction: currentFrac, getReward: opts.getReward, initialAccent: accent,
        });
        scene.add(road.group);
      }
      if (road) road.group.visible = !sport;
      groundAura.visible = !sport;
      scene.environmentIntensity = sport ? 0.48 : 1;
    }

    environment.applyTheme(cfg, accent);
    if (!sport) road?.updateRoadTheme(cfg, opts.avatarConfig.tone);
  };

  applyConfig();

  const applyQuality = () => {
    const q = opts.quality;
    const w = container.clientWidth || 800;
    const h = container.clientHeight || 480;
    const dprCap =
      q === 'high' ? 2 : q === 'medium' ? 1.4 : q === 'low' ? 0.9 : Math.min(2, w < 640 ? 1.45 : 1.75);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap, Math.sqrt(2600000 / (w * h))));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = q !== 'low';
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  applyQuality();

  /* ── Camera State ── */
  let mode: JourneyCameraMode = 'follow';
  const targetPos = new THREE.Vector3(0, 12, 26);
  const targetLook = new THREE.Vector3(0, 1.5, 0);
  const currentLook = new THREE.Vector3();
  const focusPos = new THREE.Vector3();
  const orbit = { theta: 0.4, phi: 0.34, radius: 10.5 };
  let zoom = 1;
  let celebration = { active: false, time: 0, fresh: false };
  let preview = false;
  let finishTime = 0;
  let snap = true;

  const notifyMode = (m: JourneyCameraMode) => {
    mode = m;
    opts.onModeChange?.(m);
  };

  const setMode = (m: JourneyCameraMode) => {
    notifyMode(m);
    if (m === 'overview') {
      if (sport) {
        const landscape = camera.aspect > 1.35;
        const distance = landscape ? 73 : Math.max(105, 55 / camera.aspect);
        targetPos.set(landscape ? distance * 0.34 : 0, distance * 0.94, landscape ? 0 : distance * 0.34);
        targetLook.set(0, 0, 0);
      } else {
        targetPos.set(0, 19.5, 31.5);
        targetLook.set(0.5, 1.6, -1.0);
      }
    } else if (m === 'finish') {
      const end = sport?.goalPosition ?? road!.goalPosition;
      targetLook.copy(end).add(new THREE.Vector3(0, 1.8, 0));
      targetPos.copy(end).add(new THREE.Vector3(-4.2, 4.8, 9.2));
      if (sport) {
        targetLook.set(end.x, 1.3, end.z - (sport.theme === 'football' ? 4 : 0));
        targetPos.set(end.x + 4.8, 4.5, end.z + 8);
      }
    } else if (m === 'follow') {
      zoom = 1;
    } else if (m === 'free') {
      const off = camera.position.clone().sub(focusPos).sub(new THREE.Vector3(0, 1.0, 0));
      const r = Math.max(5.5, off.length());
      orbit.theta = Math.atan2(off.x, off.z);
      orbit.phi = Math.max(0.08, Math.min(1.22, Math.asin(Math.max(-1, Math.min(1, off.y / r)))));
      orbit.radius = Math.min(42, r);
    }
  };

  const inspectCheckpoint = (index: number) => {
    const meta = getCheckpoints().find((m) => m.index === index);
    if (!meta) return;
    if (preview) setPreview(false);
    notifyMode('inspect');
    targetLook.copy(meta.position).add(new THREE.Vector3(0, 1.05, 0));
    targetPos.copy(meta.position).add(new THREE.Vector3(2.4, 3.3, 6.2));
    opts.onSelectCheckpoint?.({
      index: meta.index,
      value: meta.value,
      reward: opts.getReward(meta.index - 1),
      reached: targetFrac >= meta.f,
    });
  };

  const triggerCelebration = () => {
    celebration = { active: true, time: 0, fresh: true };
  };

  const zoomBy = (dir: number) => {
    if (mode === 'free') {
      orbit.radius = THREE.MathUtils.clamp(orbit.radius + dir * 1.9, 4.8, 44);
    } else if (mode === 'follow' || mode === 'side') {
      zoom = THREE.MathUtils.clamp(zoom + dir * 0.14, 0.5, 2.2);
    } else {
      const v = targetPos.clone().sub(targetLook);
      const len = THREE.MathUtils.clamp(v.length() + dir * 2.8, 5.5, sport ? 125 : 56);
      if (v.lengthSq() > 0.001) targetPos.copy(targetLook).add(v.normalize().multiplyScalar(len));
    }
  };

  const orbitBy = (dx: number, dy: number) => {
    if (mode !== 'free') setMode('free');
    orbit.theta -= dx;
    orbit.phi = THREE.MathUtils.clamp(orbit.phi + dy, 0.08, 1.24);
  };

  const resetView = () => {
    zoom = 1;
    setMode('follow');
  };

  const setPreview = (playing: boolean) => {
    preview = playing && !!sport;
    finishTime = 0;
    currentFrac = preview ? 0 : courseFraction(opts.roadmapConfig.theme, targetFrac);
    celebration.active = false;
    sparkMat.opacity = 0;
    wakeLife.fill(0);
    snap = true;
    resetView();
    opts.onPreviewChange?.(preview);
  };

  /* ── Raycasting Click Handler ── */
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  let pointerDown = false;
  let moved = 0;
  let lastX = 0;
  let lastY = 0;

  const onPointerDown = (e: PointerEvent) => {
    pointerDown = true;
    moved = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    container.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!pointerDown) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (moved <= 5) return;
    orbitBy(dx * 0.0075, dy * 0.0055);
  };

  const onPointerUp = (e: PointerEvent) => {
    pointerDown = false;
    try {
      container.releasePointerCapture(e.pointerId);
    } catch {}
    if (moved > 5) return;

    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);

    for (const meta of getCheckpoints()) {
      if (raycaster.intersectObjects(meta.meshGroup.children, true).length > 0) {
        inspectCheckpoint(meta.index);
        return;
      }
    }
    if (raycaster.intersectObjects(avatarRoot.children, true).length > 0) {
      triggerCelebration();
    }
  };

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    e.stopPropagation();
    zoomBy(e.deltaY > 0 ? 1 : -1);
  };

  container.addEventListener('pointerdown', onPointerDown);
  container.addEventListener('pointermove', onPointerMove);
  container.addEventListener('pointerup', onPointerUp);
  container.addEventListener('pointercancel', onPointerUp);
  container.addEventListener('wheel', onWheel, { passive: false });

  /* ── Animation Loop ── */
  const posOnCurve = new THREE.Vector3();
  const tanA = new THREE.Vector3();
  const tanB = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  const headingAt = (t: number) => {
    tanA.copy(ROAD_CURVE.getTangentAt(t));
    tanB.copy(ROAD_CURVE.getTangentAt(Math.min(1, t + 0.025)));
    tanA.add(tanB).normalize();
    return Math.atan2(tanA.x, tanA.z);
  };

  const updateFollowTargets = (yaw: number, p: THREE.Vector3) => {
    if (sport) {
      // Keep the net visible through the cuts. Look into the next bend on the track.
      const football = sport.theme === 'football';
      const angle = football ? Math.PI : sport.heading(Math.min(1, currentFrac + 0.025));
      const x = Math.sin(angle);
      const z = Math.cos(angle);
      const offset = (football ? 2.5 - 2 * THREE.MathUtils.smoothstep(currentFrac, 0.8, 0.92) : 1.55)
        * Math.min(1, camera.aspect);
      targetPos.set(p.x + (z * offset - x * 7.2) * zoom, 3.55 * zoom, p.z - (x * offset + z * 7.2) * zoom);
      targetLook.set(football ? p.x * 0.72 : p.x + x * 3, 0.72, p.z + z * 3);
      return;
    }
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    targetPos.set(p.x - fx * 6.8 * zoom, p.y + 3.4 * zoom, p.z - fz * 6.8 * zoom);
    targetLook.set(p.x + fx * 2.8, p.y + 1.15, p.z + fz * 2.8);
  };

  let smoothYaw = 0;
  let lastTime = performance.now();
  let elapsed = 0;
  let raf = 0;
  let dead = false;
  let blinkIn = 2.8;
  let blinkLeft = 0;

  const animate = () => {
    if (dead) return;
    raf = requestAnimationFrame(animate);
    const now = performance.now();
    const delta = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    elapsed += delta;

    // Smooth progress interpolation
    const prevFrac = currentFrac;
    const diff = (preview ? 1 : courseFraction(opts.roadmapConfig.theme, targetFrac)) - prevFrac;
    if (sport) {
      const step = delta / sport.duration;
      currentFrac += THREE.MathUtils.clamp(diff, -step, step);
      if (currentFrac === 1 && prevFrac < 1) triggerCelebration();
      if (preview && currentFrac === 1) {
        finishTime += delta;
        if (finishTime > 2.3) setPreview(false);
      }
    } else {
      currentFrac = Math.abs(diff) < 0.00025 ? targetFrac : prevFrac + diff * (1 - Math.exp(-delta * 2.6));
    }
    const t = mapT(currentFrac);
    const speed = Math.abs(currentFrac - prevFrac) / Math.max(delta, 0.001);
    const travelIntensity = snap ? 0 : Math.min(1, speed * (sport?.duration ?? 7.5));

    const cfg = opts.roadmapConfig;
    const speedMult = ROADMAP_SPEEDS.find((s) => s.id === cfg.ambientSpeed)?.mult ?? 1.0;
    const envT = elapsed * speedMult;
    const liveAccent = resolveRoadmapAccent(cfg, opts.avatarConfig.tone);

    // Update road, checkpoints & living environment
    if (sport) {
      sport.sample(currentFrac, posOnCurve);
      sport.update(currentFrac, targetFrac, envT, posOnCurve, travelIntensity, cfg, liveAccent);
    } else {
      ROAD_CURVE.getPointAt(t, posOnCurve);
      road?.updateRoadAnimation(envT, elapsed, delta, t, currentFrac, travelIntensity, liveAccent);
    }
    environment.update(envT, elapsed, delta, cfg);

    // Position & orient avatar squarely on the road surface
    const desiredYaw = sport ? sport.heading(currentFrac) : headingAt(t);
    if (snap) smoothYaw = desiredYaw;
    const dYaw = Math.atan2(Math.sin(desiredYaw - smoothYaw), Math.cos(desiredYaw - smoothYaw));
    smoothYaw += dYaw * (1 - Math.exp(-delta * (sport ? 12 : 6.5)));

    let extraY = 0;
    if (celebration.active) {
      if (celebration.fresh) {
        celebration.fresh = false;
        sparkPos.fill(0);
      }
      celebration.time += delta;
      const k = Math.min(1, celebration.time / 1.9);
      const spin = (1 - Math.pow(1 - k, 3)) * Math.PI * 2;
      avatarRoot.rotation.set(0, smoothYaw + spin, 0);
      extraY = Math.abs(Math.sin(Math.min(celebration.time, 1.5) * 5.6)) * 0.48 * (1 - k * 0.55);

      cheerRing.position.set(posOnCurve.x, posOnCurve.y + 0.05, posOnCurve.z);
      const rs = 0.5 + celebration.time * 3.1;
      cheerRing.scale.set(rs, rs, 1);
      cheerRingMat.opacity = Math.max(0, 0.85 - celebration.time * 0.52);

      sparkles.position.set(posOnCurve.x, posOnCurve.y + 1.25, posOnCurve.z);
      sparkMat.opacity = Math.max(0, 1.0 - celebration.time / 2.2);
      for (let i = 0; i < sparkCount; i++) {
        sparkPos[i * 3] += sparkVel[i].x * delta;
        sparkPos[i * 3 + 1] += (sparkVel[i].y - 3.6 * celebration.time) * delta;
        sparkPos[i * 3 + 2] += sparkVel[i].z * delta;
      }
      sparkGeo.attributes.position.needsUpdate = true;

      if (celebration.time > 2.2) {
        celebration.active = false;
        sparkMat.opacity = 0;
        cheerRingMat.opacity = 0;
      }
    } else {
      avatarRoot.rotation.set(0, smoothYaw, 0);
      cheerRingMat.opacity = 0;
    }

    avatarRoot.position.set(posOnCurve.x, posOnCurve.y + AVATAR_GROUND_Y + extraY, posOnCurve.z);
    avatarLight.position.set(posOnCurve.x, posOnCurve.y + 1.4, posOnCurve.z);
    avatarLight.intensity = 2.0 + travelIntensity * 1.4 + Math.sin(elapsed * 3.8) * 0.25;

    footShadow.position.set(posOnCurve.x, posOnCurve.y + 0.032, posOnCurve.z);
    const shScale = Math.max(0.55, 1 - extraY * 0.65);
    footShadow.scale.set(shScale, shScale, 1);
    footShadowMat.opacity = 0.6 * shScale;

    groundAura.position.set(posOnCurve.x, posOnCurve.y + CURB_H * 0.35, posOnCurve.z);
    const ap = 1 + Math.sin(elapsed * 3.2) * 0.08 + travelIntensity * 0.14;
    groundAura.scale.set(ap, ap, 1);
    focusPos.copy(posOnCurve);

    // Slipstream wake particles when moving
    const wAttr = wakeGeo.attributes.position as THREE.BufferAttribute;
    if (travelIntensity > 0.06 || Math.random() < 0.22) {
      const idx = wakeCursor % wakeCount;
      wakeCursor++;
      wAttr.setXYZ(
        idx,
        posOnCurve.x + (Math.random() - 0.5) * 0.58,
        posOnCurve.y + 0.25 + Math.random() * 0.55,
        posOnCurve.z + (Math.random() - 0.5) * 0.58,
      );
      wakeLife[idx] = 1.0;
    }
    for (let i = 0; i < wakeCount; i++) {
      if (wakeLife[i] > 0) {
        wakeLife[i] = Math.max(0, wakeLife[i] - delta * 1.4);
        wAttr.setY(i, wAttr.getY(i) + delta * 0.4);
      } else {
        wAttr.setY(i, -99);
      }
    }
    wAttr.needsUpdate = true;

    // Natural blinking + full articulated skeletal animation
    blinkIn -= delta;
    if (blinkIn <= 0) {
      blinkLeft = 0.12;
      blinkIn = 2.6 + Math.random() * 3.2;
    }
    blinkLeft -= delta;

    animateAvatarParts(avatarParts, elapsed, delta, {
      expression: opts.avatarConfig.expression || 'happy',
      celebrating: celebration.active,
      celebrateProgress: celebration.active ? Math.min(1, celebration.time / 1.6) : 0,
      blinkOpen: blinkLeft <= 0,
      travelSpeed: sport?.isShooting(currentFrac) ? 0 : travelIntensity,
      kick: sport && !celebration.active && currentFrac > prevFrac ? sport.kick(currentFrac) : 0,
    });

    // Camera modes
    if (mode === 'follow') {
      updateFollowTargets(smoothYaw, posOnCurve);
    } else if (mode === 'side') {
      const rx = Math.cos(smoothYaw);
      const rz = -Math.sin(smoothYaw);
      targetPos.set(
        posOnCurve.x + rx * 7.6 * zoom,
        posOnCurve.y + 2.6 * zoom,
        posOnCurve.z + rz * 7.6 * zoom,
      );
      targetLook.set(posOnCurve.x, posOnCurve.y + 1.25, posOnCurve.z);
    } else if (mode === 'free') {
      if (opts.autoRotate && !pointerDown) orbit.theta += delta * 0.36;
      const cp = Math.cos(orbit.phi);
      tmp.copy(posOnCurve);
      tmp.y += 1.0;
      targetLook.copy(tmp);
      targetPos.set(
        tmp.x + Math.sin(orbit.theta) * cp * orbit.radius,
        tmp.y + Math.sin(orbit.phi) * orbit.radius,
        tmp.z + Math.cos(orbit.theta) * cp * orbit.radius,
      );
    }

    const posRate = pointerDown ? 13 : mode === 'follow' || mode === 'side' ? 5.2 : 3.8;
    if (snap) {
      camera.position.copy(targetPos);
      currentLook.copy(targetLook);
      snap = false;
    }
    camera.position.lerp(targetPos, 1 - Math.exp(-delta * posRate));
    currentLook.lerp(targetLook, 1 - Math.exp(-delta * (pointerDown ? 15 : 6.2)));
    camera.lookAt(currentLook);

    renderer.render(scene, camera);
  };
  animate();

  const ro = new ResizeObserver(() => {
    applyQuality();
    if (mode === 'overview' && sport) setMode('overview');
  });
  ro.observe(container);

  const updateOptions = (next: Partial<JourneySceneOptions>) => {
    const prevQuality = opts.quality;
    const prevTheme = opts.roadmapConfig.theme;
    const prevProgress = opts.progress;
    opts = { ...opts, ...next };
    targetFrac = Math.min(1, Math.max(0, opts.progress / 100));

    if (next.avatarConfig) {
      const nextKey = JSON.stringify(next.avatarConfig);
      if (nextKey !== avatarKey) {
        avatarKey = nextKey;
        avatarRoot.remove(avatarParts.root);
        disposeObject(avatarParts.root);
        avatarParts = buildAvatar(next.avatarConfig, {
          withPedestal: false,
          withHoverRing: true,
          withAura: true,
        });
        avatarParts.root.scale.setScalar(AVATAR_SCALE);
        avatarRoot.add(avatarParts.root);
      }
    }

    if (next.quality && next.quality !== prevQuality) applyQuality();
    if (next.roadmapConfig || next.avatarConfig) applyConfig();
    if (prevTheme !== opts.roadmapConfig.theme || (preview && prevProgress !== opts.progress)) {
      setPreview(false);
      if (opts.autoRotate) setMode('free');
    }
  };

  return {
    updateOptions,
    setMode,
    zoomBy,
    orbitBy,
    inspectCheckpoint,
    triggerCelebration,
    resetView,
    getCheckpoints,
    setPreview,
    dispose: () => {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerup', onPointerUp);
      container.removeEventListener('pointercancel', onPointerUp);
      container.removeEventListener('wheel', onWheel);
      road?.dispose();
      sport?.dispose();
      environment.dispose();
      textures.dispose();
      disposeObject(avatarRoot);
      sparkGeo.dispose();
      wakeGeo.dispose();
      sparkMat.dispose();
      wakeMat.dispose();
      footShadow.geometry.dispose();
      footShadowMat.dispose();
      groundAura.geometry.dispose();
      groundAuraMat.dispose();
      cheerRing.geometry.dispose();
      cheerRingMat.dispose();
      lastEnvTex?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    },
  };
}
