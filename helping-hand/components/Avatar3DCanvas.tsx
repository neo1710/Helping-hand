'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import Avatar, { AvatarConfig } from './Avatar';
import {
  FiRotateCw,
  FiPlay,
  FiMaximize2,
  FiMinimize2,
  FiSun,
  FiEye,
  FiRefreshCw,
  FiChevronDown,
  FiAlertTriangle,
  FiSliders,
} from 'react-icons/fi';
import { HiSparkles } from 'react-icons/hi2';
import {
  buildAvatar,
  buildSkullGeometry,
  buildHair,
  buildAccessory,
  buildTop,
  buildPants,
  buildBackGear,
  buildAuraEffect,
  buildExpression,
  applyBodyHeight,
  fitEyes,
  updateAvatarHeadShape,
  getShadedSkinColor,
  animateAvatarParts,
  disposeObject,
  DEFAULT_EYE_COLOR,
  DEFAULT_OUTFIT_COLOR,
  DEFAULT_PANTS_COLOR,
  type AvatarParts,
} from './Avatar3DModel';
import { resolveEffectiveGarments } from './AvatarOutfits';

// Camera framing tuned for sleek stylized proportions (head-to-toe with aura & pedestal).
const CAMERA_FOV = 36;
const FRAME_HEIGHT = 5.65;
const FRAME_WIDTH = 4.35;
const FRAME_CENTER_Y = 0.08;
const CAMERA_ELEVATION = 0.36;

// Motion
const AUTO_ROTATE_SPEED = 0.65;
const DAMPING = 7.6;
const JUMP_HEIGHT = 0.56;

export type QualityTier = 'auto' | 'low' | 'medium' | 'high';

const STUDIO_THEMES = [
  {
    id: 'cyber',
    label: 'Cyber',
    bg: 'radial-gradient(circle at 50% 42%, rgba(6, 182, 212, 0.24), transparent 64%), radial-gradient(circle at 50% 96%, rgba(139, 92, 246, 0.18), transparent 60%), #050c14',
    ambient: 0.58,
    env: 0.44,
    key: 0xfff8f0,
  },
  {
    id: 'ocean',
    label: 'Ocean',
    bg: 'radial-gradient(circle at 50% 35%, rgba(56, 189, 248, 0.3), transparent 66%), radial-gradient(circle at 50% 100%, rgba(20, 184, 166, 0.26), transparent 60%), #061822',
    ambient: 0.66,
    env: 0.46,
    key: 0xe0f2fe,
  },
  {
    id: 'sunset',
    label: 'Sunset',
    bg: 'radial-gradient(circle at 50% 38%, rgba(244, 63, 94, 0.26), transparent 64%), radial-gradient(circle at 50% 96%, rgba(245, 158, 11, 0.24), transparent 60%), #180c19',
    ambient: 0.62,
    env: 0.42,
    key: 0xffedd5,
  },
  {
    id: 'studio',
    label: 'Light',
    bg: 'radial-gradient(circle at 50% 38%, rgba(255, 255, 255, 0.98), rgba(226, 232, 240, 0.94) 72%)',
    ambient: 0.84,
    env: 0.54,
    key: 0xffffff,
  },
] as const;

export const ANIMATION_PRESETS = [
  'Idle',
  'Walk',
  'Run',
  'Wave',
  'Jump',
  'Victory',
  'Determined',
  'Dance',
] as const;

export type CameraFocusMode = 'full' | 'face' | 'side' | 'legs' | 'back';

interface Avatar3DCanvasProps {
  config: AvatarConfig;
  className?: string;
  autoRotateDefault?: boolean;
  compact?: boolean;
  hideDock?: boolean;
  badgeLabel?: string;
  waveSignal?: number;
  celebrateSignal?: number;
  initialThemeIndex?: number;
  focusMode?: CameraFocusMode;
  focusSignal?: number;
  externalMotion?: string;
  onMotionChange?: (motion: string) => void;
  quality?: QualityTier;
  onQualityChange?: (q: QualityTier) => void;
}

/* ─────────────────────────── WEBGL ERROR BOUNDARY ─────────────────────────── */
class AvatarCanvasErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function isWebGLAvailable(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

function resolvePixelRatioCap(tier: QualityTier, w: number, h: number): number {
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  if (tier === 'low') return Math.min(dpr, 1.0);
  if (tier === 'medium') return Math.min(Math.max(dpr, 1.25), 1.65, Math.sqrt(1600000 / Math.max(1, w * h)));
  if (tier === 'high') return Math.min(Math.max(dpr, 1.75), 2.5, Math.sqrt(2600000 / Math.max(1, w * h)));
  // Auto
  const isSmallScreen = typeof window !== 'undefined' && window.innerWidth < 768;
  const maxPx = isSmallScreen ? 1400000 : 2300000;
  return Math.min(Math.max(dpr, isSmallScreen ? 1.25 : 1.6), 2.25, Math.sqrt(maxPx / Math.max(1, w * h)));
}

function Avatar3DFallback({
  config,
  message,
  onRetry,
}: {
  config: AvatarConfig;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        minHeight: 220,
        borderRadius: 24,
        background: 'radial-gradient(circle at 50% 42%, rgba(6, 182, 212, 0.2), transparent 65%), #071922',
        border: '1px solid var(--line)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        padding: 20,
        textAlign: 'center',
      }}
    >
      <Avatar config={config} size={136} glow />
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#94a3b8', fontSize: 12, fontWeight: 600 }}>
        <FiAlertTriangle style={{ color: '#fbbf24' }} />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          style={{
            background: 'rgba(6, 182, 212, 0.16)',
            border: '1px solid rgba(34, 211, 238, 0.4)',
            color: '#e0f2fe',
            padding: '7px 14px',
            borderRadius: 20,
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Retry 3D View
        </button>
      )}
    </div>
  );
}

function Avatar3DCanvasInner({
  config,
  className = '',
  autoRotateDefault = false,
  compact = false,
  hideDock = false,
  badgeLabel = '3D STUDIO',
  waveSignal = 0,
  celebrateSignal = 0,
  initialThemeIndex = 0,
  focusMode = 'full',
  focusSignal = 0,
  externalMotion,
  onMotionChange,
  quality: externalQuality,
  onQualityChange,
}: Avatar3DCanvasProps) {
  const studioRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const partsRef = useRef<AvatarParts | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const underLightRef = useRef<THREE.PointLight | null>(null);
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const expressionRef = useRef<string>(config.expression || 'happy');
  const initialConfigRef = useRef(config);
  const configRef = useRef(config);
  useEffect(() => {
    configRef.current = config;
  }, [config]);

  const [studioIdx, setStudioIdx] = useState(
    Math.max(0, Math.min(STUDIO_THEMES.length - 1, initialThemeIndex))
  );
  const [webglError, setWebglError] = useState<string | null>(() =>
    isWebGLAvailable() ? null : '3D preview unavailable on this device — showing 2D companion.'
  );
  const [retryCount, setRetryCount] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const spinRef = useRef({ active: false, time: 0, duration: 1.12 });
  const waveRef = useRef({ active: false, time: 0 });
  const walkBlendRef = useRef(0);
  const bounceRef = useRef(0);
  const isDraggingRef = useRef(false);
  const isPinchingRef = useRef(false);
  const pinchDistRef = useRef(0);
  const previousPointerRef = useRef({ x: 0, y: 0 });
  const rotationTargetRef = useRef({ y: 0, x: 0 });
  const gazeTargetRef = useRef({ x: 0, y: 0 });
  const gazeCurrentRef = useRef({ x: 0, y: 0 });
  const camTargetRef = useRef({ zoom: 1.0, centerY: FRAME_CENTER_Y });
  const camCurrentRef = useRef({ zoom: 1.0, centerY: FRAME_CENTER_Y });
  const hasMountedRef = useRef(false);

  const [autoRotate, setAutoRotate] = useState(autoRotateDefault);
  const [internalMotion, setInternalMotion] = useState<string>(config.defaultPose || 'Idle');
  const motion = externalMotion ?? internalMotion;
  const setMotion = (next: string) => {
    setInternalMotion(next);
    onMotionChange?.(next);
  };
  const motionRef = useRef(motion);
  useEffect(() => {
    motionRef.current = motion;
    if (motion === 'Wave') {
      waveRef.current = { active: true, time: 0 };
      rotationTargetRef.current.y = Math.round(rotationTargetRef.current.y / (Math.PI * 2)) * (Math.PI * 2);
    } else if (motion === 'Jump') {
      if (!spinRef.current.active) {
        spinRef.current = { active: true, time: 0, duration: 1.05 };
      }
    }
  }, [motion]);

  const [internalQuality, setInternalQuality] = useState<QualityTier>('auto');
  const quality = externalQuality ?? internalQuality;
  const qualityRef = useRef(quality);
  useEffect(() => {
    qualityRef.current = quality;
    const renderer = rendererRef.current;
    const container = containerRef.current;
    if (renderer && container && container.clientWidth && container.clientHeight) {
      renderer.setPixelRatio(resolvePixelRatioCap(quality, container.clientWidth, container.clientHeight));
    }
    if (sceneRef.current) {
      sceneRef.current.environmentIntensity =
        quality === 'low' ? STUDIO_THEMES[studioIdx].env * 0.55 : STUDIO_THEMES[studioIdx].env;
    }
  });

  const cycleQuality = () => {
    const order: QualityTier[] = ['auto', 'high', 'medium', 'low'];
    const next = order[(order.indexOf(quality) + 1) % order.length];
    setInternalQuality(next);
    onQualityChange?.(next);
  };

  const [dockCamState, setDockCamState] = useState<{ preset: CameraFocusMode; signal: number }>({
    preset: focusMode,
    signal: focusSignal,
  });
  const camPreset: CameraFocusMode =
    dockCamState.signal === focusSignal ? dockCamState.preset : focusMode;
  const autoRotateRef = useRef(autoRotateDefault);
  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    expressionRef.current = config.expression || 'happy';
  }, [config.expression]);

  const triggerBounce = () => {
    bounceRef.current = 1.0;
  };

  const currentTheme = STUDIO_THEMES[studioIdx];

  const moveCameraToPreset = (preset: CameraFocusMode) => {
    const yaw = partsRef.current?.root.rotation.y || 0;
    const angle =
      preset === 'back' ? Math.PI : preset === 'side' ? Math.PI * 0.48 : preset === 'legs' ? 0.16 : 0;
    const y = angle + Math.round((yaw - angle) / (2 * Math.PI)) * (2 * Math.PI);
    if (preset === 'face') {
      camTargetRef.current = { zoom: 0.46, centerY: 1.44 };
      rotationTargetRef.current = { y, x: 0.02 };
      autoRotateRef.current = false;
    } else if (preset === 'side') {
      camTargetRef.current = { zoom: 0.88, centerY: 0.25 };
      rotationTargetRef.current = { y, x: 0.02 };
      autoRotateRef.current = false;
    } else if (preset === 'legs') {
      camTargetRef.current = { zoom: 0.50, centerY: -0.96 };
      rotationTargetRef.current = { y, x: -0.04 };
      autoRotateRef.current = false;
    } else if (preset === 'back') {
      camTargetRef.current = { zoom: 0.86, centerY: 0.14 };
      rotationTargetRef.current = { y, x: 0.04 };
      autoRotateRef.current = false;
    } else {
      camTargetRef.current = { zoom: 1.0, centerY: FRAME_CENTER_Y };
      rotationTargetRef.current = { y, x: 0 };
    }
  };

  const applyCameraPreset = (preset: CameraFocusMode) => {
    setDockCamState({ preset, signal: focusSignal });
    if (preset !== 'full') setAutoRotate(false);
    moveCameraToPreset(preset);
  };

  useEffect(() => {
    if (!focusSignal) return;
    moveCameraToPreset(focusMode);
  }, [focusMode, focusSignal]);

  // Track browser fullscreen state
  useEffect(() => {
    const onFs = () => setIsFullscreen(document.fullscreenElement === studioRef.current);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = () => {
    const el = studioRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  /* ── A. Build scene ONCE ── */
  useEffect(() => {
    if (webglError) return;
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 420;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: qualityRef.current !== 'low',
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      queueMicrotask(() =>
        setWebglError('WebGL context could not be initialized — showing 2D preview.')
      );
      return;
    }
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(CAMERA_FOV, width / height, 0.1, 100);
    let baseDist = 8.4;
    const computeBaseDist = (w: number, h: number) => {
      const aspect = w / h;
      const tanHalf = Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2));
      const distForHeight = FRAME_HEIGHT / 2 / tanHalf;
      const distForWidth = FRAME_WIDTH / 2 / (tanHalf * aspect);
      baseDist = Math.max(distForHeight, distForWidth);
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    };
    computeBaseDist(width, height);

    const sizeRenderer = (w: number, h: number) => {
      const ratio = resolvePixelRatioCap(qualityRef.current, w, h);
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h);
    };
    sizeRenderer(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.90;
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    // Handle WebGL context loss gracefully
    const onLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D graphics context was lost. Click retry to restore.');
    };
    const onRestored = () => {
      setWebglError(null);
      setRetryCount((n) => n + 1);
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored, false);

    // Studio environment map for natural crisp eye/armor/fabric reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    const room = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(room, 0.04);
    room.dispose();
    scene.environment = envTarget.texture;
    scene.environmentIntensity =
      qualityRef.current === 'low' ? STUDIO_THEMES[0].env * 0.55 : STUDIO_THEMES[0].env;
    pmremGenerator.dispose();

    // Balanced Four-Point + Dynamic Aura Lighting
    const ambient = new THREE.AmbientLight(0xffffff, STUDIO_THEMES[0].ambient);
    scene.add(ambient);
    ambientLightRef.current = ambient;

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.42);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(STUDIO_THEMES[0].key, 2.08);
    keyLight.position.set(4.2, 5.1, 4.8);
    scene.add(keyLight);
    keyLightRef.current = keyLight;

    const initialCfg = initialConfigRef.current;

    const rimLight = new THREE.DirectionalLight(initialCfg.tone || '#06b6d4', 1.95);
    rimLight.position.set(-3.7, 3.2, -3.4);
    scene.add(rimLight);
    rimLightRef.current = rimLight;

    const softFill = new THREE.DirectionalLight(0xffece0, 0.52);
    softFill.position.set(-2.4, -0.7, 3.4);
    scene.add(softFill);

    const underLight = new THREE.PointLight(initialCfg.tone || '#06b6d4', 0.8, 5);
    underLight.position.set(0, -1.75, 0.9);
    scene.add(underLight);
    underLightRef.current = underLight;

    // Character
    const parts = buildAvatar(initialCfg);
    const performer = new THREE.Group();
    parts.root.add(performer);
    performer.add(parts.hipGroup);
    scene.add(parts.root);
    partsRef.current = parts;

    // Respect reduced motion preference
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const clock = new THREE.Timer();
    clock.connect(document);
    let t = 0;
    let frameId = 0;
    let blinkIn = 2.4;
    let blinkElapsed = 0;
    let blinking = false;
    const blinkDuration = 0.17;
    let doubleBlinkQueued = false;
    let isVisible = true;
    let isTabVisible = !document.hidden;

    const animate = () => {
      if (!isVisible || !isTabVisible) {
        frameId = 0;
        return;
      }
      frameId = requestAnimationFrame(animate);
      clock.update();
      const delta = Math.min(clock.getDelta(), 0.1);
      t += prefersReducedMotion ? delta * 0.2 : delta;
      const target = rotationTargetRef.current;

      performer.position.y = 0;
      performer.rotation.y = 0;

      // Smooth curved blink
      let blinkAmount = 0;
      if (blinking) {
        blinkElapsed += delta;
        const bp = Math.min(1, blinkElapsed / blinkDuration);
        if (bp < 0.36) blinkAmount = Math.sin((bp / 0.36) * (Math.PI / 2));
        else if (bp < 0.50) blinkAmount = 1;
        else blinkAmount = Math.cos(((bp - 0.50) / 0.50) * (Math.PI / 2));
        if (bp >= 1) {
          blinking = false;
          blinkElapsed = 0;
          if (doubleBlinkQueued) {
            doubleBlinkQueued = false;
            blinkIn = 0.14;
          } else {
            blinkIn = 2.2 + Math.random() * 2.8;
            if (Math.random() < 0.22) doubleBlinkQueued = true;
          }
        }
      } else {
        blinkIn -= delta;
        if (blinkIn <= 0) {
          blinking = true;
          blinkElapsed = 0;
        }
      }

      const gazeEase = 1 - Math.exp(-10 * delta);
      gazeCurrentRef.current.x += (gazeTargetRef.current.x - gazeCurrentRef.current.x) * gazeEase;
      gazeCurrentRef.current.y += (gazeTargetRef.current.y - gazeCurrentRef.current.y) * gazeEase;

      const preview = motionRef.current;
      const walkTarget = spinRef.current.active
        ? 0
        : preview === 'Run'
        ? 1
        : preview === 'Walk'
        ? 0.36
        : 0;
      walkBlendRef.current += (walkTarget - walkBlendRef.current) * (1 - Math.exp(-9 * delta));

      const wave = waveRef.current;
      const spin = spinRef.current;
      if (wave.active && !spin.active) {
        wave.time += delta;
        if (wave.time > 1.9 && preview !== 'Wave') {
          wave.active = false;
          wave.time = 0;
        } else if (preview === 'Wave' && wave.time > 1.9) {
          wave.time = 0.35;
        }
      }

      let celebrateProgress = 0;
      if (spin.active) {
        spin.time += delta;
        celebrateProgress = Math.min(1, spin.time / spin.duration);
        if (celebrateProgress >= 0.14 && celebrateProgress <= 0.78) {
          const air = (celebrateProgress - 0.14) / 0.64;
          if (preview !== 'Jump') {
            performer.rotation.y = THREE.MathUtils.smoothstep(air, 0, 1) * Math.PI * 2;
          }
          performer.position.y = 4 * air * (1 - air) * JUMP_HEIGHT;
        }
        if (celebrateProgress >= 1) {
          spin.active = false;
          spin.time = 0;
          if (preview === 'Jump') {
            // Keep looping Jump gently while selected
            spin.active = true;
          }
        }
      } else if (autoRotateRef.current && !isDraggingRef.current && !prefersReducedMotion) {
        target.y += delta * AUTO_ROTATE_SPEED;
      }

      animateAvatarParts(parts, t, delta, {
        expression: expressionRef.current,
        celebrating: spin.active,
        dancing: preview === 'Dance',
        pose: preview,
        celebrateProgress,
        waving: (wave.active || preview === 'Wave') && !spin.active,
        waveTime: wave.time,
        blinkAmount,
        travelSpeed: spin.active ? 0 : walkBlendRef.current,
        lookX: isDraggingRef.current ? 0 : gazeCurrentRef.current.x,
        lookY: isDraggingRef.current ? 0 : gazeCurrentRef.current.y,
      });

      // Tactile customization pop-in bounce
      if (bounceRef.current > 0.005) {
        bounceRef.current *= Math.exp(-10 * delta);
        const pulse = Math.sin(bounceRef.current * Math.PI * 1.4) * bounceRef.current * 0.038;
        performer.scale.set(1 + pulse, 1 - pulse * 0.5, 1 + pulse);
      } else if (performer.scale.x !== 1 || performer.scale.y !== 1) {
        performer.scale.set(1, 1, 1);
      }

      const k = 1 - Math.exp(-DAMPING * delta);
      parts.root.rotation.y += (target.y - parts.root.rotation.y) * k;
      parts.root.rotation.x += (target.x - parts.root.rotation.x) * k;

      const ck = 1 - Math.exp(-6.8 * delta);
      const targetZoom = camTargetRef.current.zoom;
      const tallHair = Math.max(0, (parts.hair.userData.height || 1.1) - 1.29);
      const clearance =
        camTargetRef.current.centerY > 1.2 && targetZoom < 0.55
          ? Math.max(configRef.current.accessory === 'halo' ? 0.075 : 0, tallHair * 0.22)
          : 0;
      camCurrentRef.current.zoom += (targetZoom + clearance - camCurrentRef.current.zoom) * ck;
      camCurrentRef.current.centerY += (camTargetRef.current.centerY - camCurrentRef.current.centerY) * ck;
      const dist = baseDist * camCurrentRef.current.zoom * (1 + 0.22 * performer.position.y);
      const elev = CAMERA_ELEVATION * Math.min(1, camCurrentRef.current.zoom);
      camera.position.set(0, camCurrentRef.current.centerY + elev, dist);
      camera.lookAt(0, camCurrentRef.current.centerY, 0);

      renderer.render(scene, camera);
    };

    const resumeIfNeeded = () => {
      if (isVisible && isTabVisible && !frameId) {
        clock.reset();
        frameId = requestAnimationFrame(animate);
      }
    };

    animate();

    // Pause when offscreen or tab hidden
    const visibility = new IntersectionObserver((entries) => {
      isVisible = entries[entries.length - 1].isIntersecting;
      if (isVisible) resumeIfNeeded();
      else if (frameId) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      }
    });
    visibility.observe(container);

    const onVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible) resumeIfNeeded();
      else if (frameId) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      sizeRenderer(w, h);
      computeBaseDist(w, h);
    });
    resizeObserver.observe(container);

    return () => {
      if (frameId) cancelAnimationFrame(frameId);
      visibility.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      clock.dispose();
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      envTarget.dispose();
      disposeObject(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
      hasMountedRef.current = false;
      partsRef.current = null;
      sceneRef.current = null;
      rendererRef.current = null;
      rimLightRef.current = null;
      underLightRef.current = null;
      ambientLightRef.current = null;
      keyLightRef.current = null;
    };
  }, [webglError, retryCount]);

  /* ── B. React to studio backdrop lighting mood ── */
  useEffect(() => {
    if (ambientLightRef.current) ambientLightRef.current.intensity = currentTheme.ambient;
    if (keyLightRef.current) keyLightRef.current.color.setHex(currentTheme.key);
    if (sceneRef.current) {
      sceneRef.current.environmentIntensity =
        quality === 'low' ? currentTheme.env * 0.55 : currentTheme.env;
    }
  }, [currentTheme, quality]);

  /* ── C. React to color changes without geometry rebuilds ── */
  useEffect(() => {
    const p = partsRef.current;
    if (!p) return;
    p.skinMat.color.set(config.skin);
    p.noseMat.color.copy(getShadedSkinColor(config.skin, 0.14));
    p.toneMat.color.set(config.tone);
    p.outfitMat.color.set(config.outfitColor || DEFAULT_OUTFIT_COLOR);
    p.pantsMat.color.set(config.pantsColor || DEFAULT_PANTS_COLOR);
    p.root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      const syncKey = mesh.userData?.syncColor;
      if (!syncKey || !(mesh.material instanceof THREE.MeshStandardMaterial)) return;
      if (syncKey === 'skin') mesh.material.color.set(config.skin);
      else if (syncKey === 'outfit') mesh.material.color.set(config.outfitColor || DEFAULT_OUTFIT_COLOR);
      else if (syncKey === 'pants') mesh.material.color.set(config.pantsColor || DEFAULT_PANTS_COLOR);
      else if (syncKey === 'tone') mesh.material.color.set(config.tone);
    });
    p.ringMat.color.set(config.tone);
    p.ringMat.emissive.set(config.tone);
    p.eyeMat.uniforms.iris.value.set(config.eyesColor || DEFAULT_EYE_COLOR);
    if (p.floorGlowMat) p.floorGlowMat.color.set(config.tone);
    if (rimLightRef.current) rimLightRef.current.color.set(config.tone);
    if (underLightRef.current) underLightRef.current.color.set(config.tone);
  }, [config.skin, config.tone, config.outfitColor, config.pantsColor, config.eyesColor]);

  /* ── D. React to top, full outfit, body shape & wrist/neck accessories ── */
  const effGarments = resolveEffectiveGarments(config);
  useEffect(() => {
    const p = partsRef.current;
    if (!p || !hasMountedRef.current) return;
    const armRig = buildTop(
      p.topGroup,
      effGarments.top,
      p.outfitMat,
      p.toneMat,
      p.ringMat,
      p.skinMat,
      config.bodyStyle,
      config.extraAccessory || 'none',
      config.handAccessory || 'none'
    );
    for (const key of Object.keys(armRig) as (keyof typeof armRig)[]) {
      armRig[key].quaternion.copy(p[key].quaternion);
      p[key] = armRig[key];
    }
    applyBodyHeight(p, config.bodyStyle);
    triggerBounce();
  }, [
    effGarments.top,
    config.bodyStyle,
    config.extraAccessory,
    config.handAccessory,
    config.tone,
  ]);

  /* ── E. React to bottoms, full outfit, shoes, body shape & bag ── */
  useEffect(() => {
    const p = partsRef.current;
    if (!p || !hasMountedRef.current) return;
    const legRig = buildPants(
      p.hipGroup,
      p.pantsGroup,
      effGarments.bottom,
      p.pantsMat,
      p.toneMat,
      p.ringMat,
      p.skinMat,
      effGarments.shoe,
      config.bodyStyle,
      config.bagAccessory || 'none'
    );
    for (const key of Object.keys(legRig) as (keyof typeof legRig)[]) {
      legRig[key].quaternion.copy(p[key].quaternion);
      p[key] = legRig[key];
    }
    applyBodyHeight(p, config.bodyStyle);
    triggerBounce();
  }, [effGarments.bottom, effGarments.shoe, config.bodyStyle, config.bagAccessory, config.tone]);

  /* ── F. React to facial sculpting, hair & head accessories ── */
  const previousLook = useRef(config);
  useEffect(() => {
    const p = partsRef.current;
    const before = previousLook.current;
    previousLook.current = config;
    if (!p || !hasMountedRef.current) return;
    const changed = (...fields: (keyof AvatarConfig)[]) =>
      fields.some((key) => config[key] !== before[key]);

    if (changed('headShape', 'chinStyle')) {
      updateAvatarHeadShape(p, config);
      triggerBounce();
      return;
    }
    if (
      changed('noseStyle', 'faceDetail', 'blushEnabled') ||
      (changed('hairColor') && ['stubble', 'beard'].includes(config.faceDetail || ''))
    ) {
      p.skullMesh.geometry.dispose();
      p.skullMesh.geometry = buildSkullGeometry(config.headShape, config.chinStyle, config);
    }
    if (changed('eyeStyle', 'noseStyle', 'eyeliner')) fitEyes(p, config);
    if (changed('expression', 'hairColor', 'noseStyle', 'eyebrowStyle', 'skin', 'faceDetail', 'lipColor')) {
      buildExpression(p.expression, config);
    }
    if (changed('hairStyle', 'hairColor', 'tone', 'hairHighlight', 'accessory', 'backGear')) {
      buildHair(p.hair, config.hairStyle, config.hairColor, config.tone, config);
    }
    if (changed('accessory', 'tone', 'outfitColor', 'hairStyle')) {
      buildAccessory(p.accessory, config.accessory || 'none', config.tone, config.outfitColor, config);
    }
    if (changed('hairStyle', 'accessory', 'expression', 'noseStyle', 'eyebrowStyle')) triggerBounce();
  }, [config]);

  useEffect(() => {
    const p = partsRef.current;
    if (!p || !hasMountedRef.current) return;
    buildBackGear(p.backGear, config.backGear || 'none', config.tone);
    triggerBounce();
  }, [config.backGear, config.tone]);

  useEffect(() => {
    const p = partsRef.current;
    if (!p) return;
    if (hasMountedRef.current) buildAuraEffect(p.aura, config.auraEffect || 'ring', config.tone);
    hasMountedRef.current = true;
  }, [config.auraEffect, config.tone]);

  /* ── G. Drag, hover gaze, non-passive wheel & pinch zoom ── */
  const applyZoomDelta = (delta: number) => {
    const nextZoom = THREE.MathUtils.clamp(camTargetRef.current.zoom + delta, 0.42, 1.45);
    camTargetRef.current.zoom = nextZoom;
    if (camTargetRef.current.centerY < 0 || camTargetRef.current.centerY === 0.14) return;
    const faceBlend = THREE.MathUtils.clamp((0.86 - nextZoom) / 0.42, 0, 1);
    camTargetRef.current.centerY = THREE.MathUtils.lerp(FRAME_CENTER_Y, 1.42, faceBlend);
  };

  useEffect(() => {
    const studio = studioRef.current;
    if (!studio) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      applyZoomDelta(e.deltaY * 0.0012);
    };

    const getTouchDist = (t: TouchList) =>
      Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        isPinchingRef.current = true;
        isDraggingRef.current = false;
        pinchDistRef.current = getTouchDist(e.touches);
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && isPinchingRef.current) {
        e.preventDefault();
        e.stopPropagation();
        const dist = getTouchDist(e.touches);
        const diff = pinchDistRef.current - dist;
        pinchDistRef.current = dist;
        applyZoomDelta(diff * 0.0038);
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) isPinchingRef.current = false;
    };

    studio.addEventListener('wheel', onWheel, { passive: false });
    studio.addEventListener('touchstart', onTouchStart, { passive: false });
    studio.addEventListener('touchmove', onTouchMove, { passive: false });
    studio.addEventListener('touchend', onTouchEnd);
    studio.addEventListener('touchcancel', onTouchEnd);

    return () => {
      studio.removeEventListener('wheel', onWheel);
      studio.removeEventListener('touchstart', onTouchStart);
      studio.removeEventListener('touchmove', onTouchMove);
      studio.removeEventListener('touchend', onTouchEnd);
      studio.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  const handlePointerDown = (clientX: number, clientY: number) => {
    if (isPinchingRef.current) return;
    isDraggingRef.current = true;
    previousPointerRef.current = { x: clientX, y: clientY };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = -(((e.clientY - rect.top) / rect.height - 0.5) * 2);
      gazeTargetRef.current = { x: nx, y: ny };
    }
    if (!isDraggingRef.current || isPinchingRef.current) return;
    const dx = e.clientX - previousPointerRef.current.x;
    const dy = e.clientY - previousPointerRef.current.y;
    const target = rotationTargetRef.current;
    target.y += dx * 0.013;
    target.x = Math.max(-0.42, Math.min(0.42, target.x + dy * 0.009));
    previousPointerRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
  };
  const handlePointerLeave = () => {
    isDraggingRef.current = false;
    gazeTargetRef.current = { x: 0, y: 0 };
  };

  const triggerCelebrationSpin = () => {
    if (spinRef.current.active) return;
    spinRef.current = { active: true, time: 0, duration: 1.12 };
  };

  const triggerWave = () => {
    if (waveRef.current.active) return;
    waveRef.current = { active: true, time: 0 };
    rotationTargetRef.current.y = Math.round(rotationTargetRef.current.y / (Math.PI * 2)) * (Math.PI * 2);
  };

  const prevWaveSignalRef = useRef(waveSignal);
  useEffect(() => {
    if (waveSignal > prevWaveSignalRef.current) {
      waveRef.current = { active: true, time: 0 };
      rotationTargetRef.current.y = Math.round(rotationTargetRef.current.y / (Math.PI * 2)) * (Math.PI * 2);
    }
    prevWaveSignalRef.current = waveSignal;
  }, [waveSignal]);

  const prevCelebrateSignalRef = useRef(celebrateSignal);
  useEffect(() => {
    if (celebrateSignal > prevCelebrateSignalRef.current && !spinRef.current.active) {
      spinRef.current = { active: true, time: 0, duration: 1.12 };
    }
    prevCelebrateSignalRef.current = celebrateSignal;
  }, [celebrateSignal]);

  if (webglError) {
    return (
      <Avatar3DFallback
        config={config}
        message={webglError}
        onRetry={() => {
          if (isWebGLAvailable()) {
            setWebglError(null);
            setRetryCount((n) => n + 1);
          }
        }}
      />
    );
  }

  return (
    <div
      ref={studioRef}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: compact ? 165 : 170,
        borderRadius: isFullscreen ? 0 : 24,
        overflow: 'hidden',
        background: currentTheme.bg,
        border: isFullscreen ? 'none' : '1px solid var(--line)',
        touchAction: 'none',
        overscrollBehavior: 'contain',
        userSelect: 'none',
        cursor: 'grab',
        transition: 'background 0.4s ease',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), var(--card-shadow)',
      }}
      className={className}
      onPointerDown={(e) => handlePointerDown(e.clientX, e.clientY)}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      onDoubleClick={triggerCelebrationSpin}
    >
      {/* Subtle studio grid horizon */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            currentTheme.id === 'studio'
              ? 'linear-gradient(rgba(15,23,42,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(15,23,42,0.05) 1px, transparent 1px)'
              : 'linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
          pointerEvents: 'none',
        }}
      />

      {/* Three.js canvas */}
      <div
        ref={containerRef}
        className="avatar-viewport"
        style={{ position: 'absolute', top: 0, left: 0, right: 0, touchAction: 'none', overscrollBehavior: 'contain' }}
      />

      {/* Top-left badge */}
      <div
        style={{
          position: 'absolute',
          top: compact ? 10 : 12,
          left: compact ? 10 : 12,
          display: 'flex',
          gap: 6,
          alignItems: 'center',
          pointerEvents: 'none',
        }}
      >
        <span
          className="avatar-studio-badge"
          style={{
            background: 'rgba(7, 25, 34, 0.78)',
            backdropFilter: 'blur(10px)',
            color: '#eaf6fa',
            fontWeight: 800,
            borderRadius: 20,
            border: '1px solid rgba(34, 211, 238, 0.28)',
            letterSpacing: '0.05em',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
          }}
        >
          <HiSparkles style={{ color: config.tone, fontSize: compact ? 10 : 11 }} />
          <span>{badgeLabel}</span>
        </span>
      </div>

      {/* Top-right studio lighting, quality & fullscreen controls */}
      {!compact && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          style={{ position: 'absolute', top: 12, right: 12, display: 'flex', gap: 6, pointerEvents: 'auto' }}
        >
          <button
            type="button"
            className="avatar-studio-theme-btn"
            onClick={cycleQuality}
            title="Switch Render Quality (Auto / High / Medium / Low)"
            aria-label={`Render quality: ${quality}`}
            style={{
              background: 'rgba(7, 25, 34, 0.78)',
              backdropFilter: 'blur(10px)',
              color: '#eaf6fa',
              fontWeight: 700,
              borderRadius: 20,
              border: '1px solid rgba(255, 255, 255, 0.16)',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              textTransform: 'capitalize',
            }}
          >
            <FiSliders style={{ fontSize: 10.5, color: '#22d3ee' }} />
            <span>{quality}</span>
          </button>

          <button
            type="button"
            className="avatar-studio-theme-btn"
            onClick={() => setStudioIdx((idx) => (idx + 1) % STUDIO_THEMES.length)}
            title="Switch Studio Lighting & Backdrop"
            aria-label={`Lighting theme: ${currentTheme.label}`}
            style={{
              background: 'rgba(7, 25, 34, 0.78)',
              backdropFilter: 'blur(10px)',
              color: '#eaf6fa',
              fontWeight: 700,
              borderRadius: 20,
              border: '1px solid rgba(255, 255, 255, 0.16)',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <FiSun style={{ fontSize: 11, color: '#fbbf24' }} />
            <span>{currentTheme.label}</span>
          </button>

          <button
            type="button"
            className="avatar-studio-theme-btn"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Preview'}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Preview'}
            style={{
              background: 'rgba(7, 25, 34, 0.78)',
              backdropFilter: 'blur(10px)',
              color: '#eaf6fa',
              borderRadius: 20,
              border: '1px solid rgba(255, 255, 255, 0.16)',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '5px 8px',
            }}
          >
            {isFullscreen ? <FiMinimize2 style={{ fontSize: 12 }} /> : <FiMaximize2 style={{ fontSize: 12 }} />}
          </button>
        </div>
      )}

      {/* Bottom control dock */}
      {(!hideDock || !compact) && (
        <div
          className="avatar-dock-row"
          style={{
            position: 'absolute',
            left: 10,
            right: 10,
            bottom: compact ? 10 : 8,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 5,
            pointerEvents: 'none',
            zIndex: 10,
          }}
        >
          {!hideDock && (
            <div
              className="avatar-dock"
              onPointerDown={(e) => e.stopPropagation()}
              style={{
                display: 'inline-flex',
                gap: 4,
                alignItems: 'center',
                background: 'rgba(7, 25, 34, 0.88)',
                backdropFilter: 'blur(14px)',
                padding: '4px 8px',
                borderRadius: 30,
                border: '1px solid rgba(34, 211, 238, 0.28)',
                boxShadow: '0 8px 28px rgba(2, 10, 14, 0.45)',
                pointerEvents: 'auto',
                width: 'fit-content',
                maxWidth: '100%',
                overflowX: 'auto',
                scrollbarWidth: 'none',
              }}
            >
              <button
                type="button"
                onClick={() => setAutoRotate((r) => !r)}
                title={autoRotate ? 'Stop Rotation' : 'Auto-Rotate 360°'}
                aria-label="Toggle auto-rotate"
                aria-pressed={autoRotate}
                style={{
                  background: autoRotate ? 'var(--brand)' : 'transparent',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '50%',
                  width: 30,
                  height: 30,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  fontSize: 13,
                  flexShrink: 0,
                }}
              >
                <FiRotateCw />
              </button>

              {(
                [
                  { id: 'face', label: 'Face', icon: FiEye, title: 'Face Close-Up' },
                  { id: 'side', label: 'Side', icon: FiRefreshCw, title: 'Side Profile' },
                  { id: 'legs', label: 'Legs', icon: FiChevronDown, title: 'Bottoms & Shoes' },
                  { id: 'back', label: 'Back', icon: FiRefreshCw, title: 'Back View' },
                ] as const
              ).map(({ id, label, icon: Icon, title }) => {
                const active = camPreset === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className="avatar-dock-text-btn"
                    onClick={() => applyCameraPreset(active ? 'full' : id)}
                    title={title}
                    aria-pressed={active}
                    style={{
                      background: active ? `${config.tone}33` : 'transparent',
                      color: active ? config.tone : '#fff',
                      border: active ? `1px solid ${config.tone}66` : '1px solid transparent',
                      borderRadius: 20,
                      padding: '0 8px',
                      height: 30,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      cursor: 'pointer',
                      fontSize: 'var(--text-xs)',
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}
                  >
                    <Icon style={{ fontSize: 11.5 }} />
                    {!compact && <span className="avatar-dock-label">{label}</span>}
                  </button>
                );
              })}

              <span style={{ width: 1, height: 18, background: 'rgba(255,255,255,0.14)', flexShrink: 0 }} />

              <button
                type="button"
                className="avatar-dock-wave-btn"
                onClick={triggerWave}
                title="Wave Hello!"
                style={{
                  background: 'transparent',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 20,
                  padding: '0 8px',
                  height: 30,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  fontSize: 'var(--text-xs)',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                Wave
              </button>

              <select
                aria-label="Animation preview"
                title="Preview an animation"
                value={motion}
                onChange={(e) => setMotion(e.target.value)}
                style={{
                  color: '#fff',
                  background: '#163242',
                  border: '1px solid #335266',
                  borderRadius: 16,
                  height: 30,
                  padding: '0 6px',
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                {ANIMATION_PRESETS.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>

              <button
                type="button"
                onClick={triggerCelebrationSpin}
                title="Celebrate Spin Jump!"
                aria-label="Celebrate spin jump"
                style={{
                  background: 'transparent',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '50%',
                  width: 30,
                  height: 30,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  fontSize: 13,
                  flexShrink: 0,
                }}
              >
                <FiPlay />
              </button>

              <button
                type="button"
                onClick={() => applyCameraPreset('full')}
                title="Reset Camera Front View"
                aria-label="Reset camera"
                style={{
                  background: 'transparent',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '50%',
                  width: 30,
                  height: 30,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  fontSize: 12.5,
                  flexShrink: 0,
                }}
              >
                <FiMaximize2 />
              </button>
            </div>
          )}

          {!compact && (
            <div
              className="hidden-mobile avatar-dock-hint"
              style={{
                color: currentTheme.id === 'studio' ? '#475569' : 'rgba(203, 213, 225, 0.72)',
                pointerEvents: 'none',
              }}
            >
              Drag · Scroll / Pinch Zoom · Double-Click to Celebrate
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function Avatar3DCanvas(props: Avatar3DCanvasProps) {
  return (
    <AvatarCanvasErrorBoundary
      fallback={
        <Avatar3DFallback
          config={props.config}
          message="3D viewer encountered an error — showing 2D preview."
        />
      }
    >
      <Avatar3DCanvasInner {...props} />
    </AvatarCanvasErrorBoundary>
  );
}
