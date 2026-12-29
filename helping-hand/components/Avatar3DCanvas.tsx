'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AvatarConfig } from './Avatar';
import { FiRotateCw, FiPlay, FiMaximize2, FiSun, FiEye, FiRefreshCw } from 'react-icons/fi';
import { HiSparkles } from 'react-icons/hi2';
import {
  buildAvatar,
  buildHair,
  buildAccessory,
  buildOutfit,
  buildBackGear,
  buildAuraEffect,
  buildExpression,
  updateAvatarHeadShape,
  getShadedSkinColor,
  animateAvatarParts,
  disposeObject,
  DEFAULT_EYE_COLOR,
  DEFAULT_OUTFIT_COLOR,
  type AvatarParts,
} from './Avatar3DModel';

// Camera framing. Adjusted to show full character, wings/cape, halo, and pedestal cleanly.
const CAMERA_FOV = 36;
const FRAME_HEIGHT = 5.4;
const FRAME_WIDTH = 4.6;
const FRAME_CENTER_Y = 0.05;
const CAMERA_ELEVATION = 0.52;

// Motion
const AUTO_ROTATE_SPEED = 0.65;
const DAMPING = 7.2;
const FLOAT_HEIGHT = 0.055;
const FLOAT_SPEED = 2.0;
const SPIN_SPEED = 9.5;
const JUMP_HEIGHT = 0.45;

// Preview studio backdrops (preview only — does not affect saved avatar)
const STUDIO_THEMES = [
  {
    id: 'cyber',
    label: 'Cyber',
    bg: 'radial-gradient(circle at 50% 42%, rgba(6, 182, 212, 0.24), transparent 64%), radial-gradient(circle at 50% 96%, rgba(139, 92, 246, 0.18), transparent 60%), #050c14',
    ambient: 0.72,
    env: 0.9,
    key: 0xfff8f0,
  },
  {
    id: 'ocean',
    label: 'Ocean',
    bg: 'radial-gradient(circle at 50% 35%, rgba(56, 189, 248, 0.3), transparent 66%), radial-gradient(circle at 50% 100%, rgba(20, 184, 166, 0.26), transparent 60%), #061822',
    ambient: 0.82,
    env: 0.95,
    key: 0xe0f2fe,
  },
  {
    id: 'sunset',
    label: 'Sunset',
    bg: 'radial-gradient(circle at 50% 38%, rgba(244, 63, 94, 0.26), transparent 64%), radial-gradient(circle at 50% 96%, rgba(245, 158, 11, 0.24), transparent 60%), #180c19',
    ambient: 0.78,
    env: 0.9,
    key: 0xffedd5,
  },
  {
    id: 'studio',
    label: 'Light',
    bg: 'radial-gradient(circle at 50% 38%, rgba(255, 255, 255, 0.98), rgba(226, 232, 240, 0.94) 72%)',
    ambient: 1.0,
    env: 1.05,
    key: 0xffffff,
  },
] as const;

export type CameraFocusMode = 'full' | 'face' | 'back';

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
}

export default function Avatar3DCanvas({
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
}: Avatar3DCanvasProps) {
  const studioRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const partsRef = useRef<AvatarParts | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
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

  const [autoRotate, setAutoRotate] = useState(autoRotateDefault);
  const [studioIdx, setStudioIdx] = useState(
    Math.max(0, Math.min(STUDIO_THEMES.length - 1, initialThemeIndex))
  );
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

  const spinRef = useRef({ active: false, angle: 0 });
  const waveRef = useRef({ active: false, time: 0 });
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

  const triggerBounce = () => {
    bounceRef.current = 1.0;
  };

  const currentTheme = STUDIO_THEMES[studioIdx];

  const moveCameraToPreset = (preset: CameraFocusMode) => {
    if (preset === 'face') {
      camTargetRef.current = { zoom: 0.52, centerY: 0.68 };
      rotationTargetRef.current = { y: 0, x: 0.02 };
      autoRotateRef.current = false;
    } else if (preset === 'back') {
      camTargetRef.current = { zoom: 0.94, centerY: 0.08 };
      rotationTargetRef.current = { y: Math.PI, x: 0.04 };
      autoRotateRef.current = false;
    } else {
      camTargetRef.current = { zoom: 1.0, centerY: FRAME_CENTER_Y };
      rotationTargetRef.current = { y: 0, x: 0 };
    }
  };

  const applyCameraPreset = (preset: CameraFocusMode) => {
    setDockCamState({ preset, signal: focusSignal });
    if (preset === 'face' || preset === 'back') {
      setAutoRotate(false);
    }
    moveCameraToPreset(preset);
  };

  // React to external camera focus requests from Avatar Studio tabs
  useEffect(() => {
    if (!focusSignal) return;
    moveCameraToPreset(focusMode);
  }, [focusMode, focusSignal]);

  /* ── A. Build the scene ONCE ───────────────────────────── */
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 420;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(CAMERA_FOV, width / height, 0.1, 100);
    let baseDist = 8.8;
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

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    /* ── Procedural Studio Environment Map (crisp reflections on eyes, visor, armor, metals) ── */
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = STUDIO_THEMES[0].env;
    pmremGenerator.dispose();

    /* ── Studio Four-Point + Dynamic Aura Lighting ── */
    const ambient = new THREE.AmbientLight(0xffffff, STUDIO_THEMES[0].ambient);
    scene.add(ambient);
    ambientLightRef.current = ambient;

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.65);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(STUDIO_THEMES[0].key, 2.55);
    keyLight.position.set(3.2, 5.2, 4.8);
    scene.add(keyLight);
    keyLightRef.current = keyLight;

    const initialCfg = initialConfigRef.current;

    const rimLight = new THREE.DirectionalLight(initialCfg.tone || '#06b6d4', 2.8);
    rimLight.position.set(-3.6, 3.2, -3.4);
    scene.add(rimLight);
    rimLightRef.current = rimLight;

    const softFill = new THREE.DirectionalLight(0xe2e8f0, 0.8);
    softFill.position.set(-2.4, -0.8, 3.2);
    scene.add(softFill);

    const underLight = new THREE.PointLight(initialCfg.tone || '#06b6d4', 3.2, 6.5);
    underLight.position.set(0, -1.25, 0.9);
    scene.add(underLight);
    underLightRef.current = underLight;

    /* ── Character ── */
    const parts = buildAvatar(initialCfg);
    scene.add(parts.root);
    partsRef.current = parts;

    /* ── Animation loop ── */
    const clock = new THREE.Clock();
    let frameId = 0;
    let blinkIn = 2.6;
    let blinkLeft = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.1);
      const t = clock.elapsedTime;
      const target = rotationTargetRef.current;

      // Subtle breathing float
      let y = Math.sin(t * FLOAT_SPEED) * FLOAT_HEIGHT;

      // Blink
      blinkIn -= delta;
      if (blinkIn <= 0) {
        blinkLeft = 0.12;
        blinkIn = 2.5 + Math.random() * 2.4;
      }
      blinkLeft -= delta;

      // Smooth gaze tracking
      const gazeEase = 1 - Math.exp(-9 * delta);
      gazeCurrentRef.current.x += (gazeTargetRef.current.x - gazeCurrentRef.current.x) * gazeEase;
      gazeCurrentRef.current.y += (gazeTargetRef.current.y - gazeCurrentRef.current.y) * gazeEase;

      // Full character animation
      const wave = waveRef.current;
      const spin = spinRef.current;
      if (wave.active && !spin.active) {
        wave.time += delta;
        if (wave.time > 1.8) {
          wave.active = false;
          wave.time = 0;
        }
      }

      animateAvatarParts(parts, t, delta, {
        expression: expressionRef.current,
        celebrating: spin.active,
        waving: wave.active && !spin.active,
        waveTime: wave.time,
        blinkOpen: blinkLeft <= 0,
        lookX: isDraggingRef.current ? 0 : gazeCurrentRef.current.x,
        lookY: isDraggingRef.current ? 0 : gazeCurrentRef.current.y,
      });

      // Tactile customization pop-in bounce
      if (bounceRef.current > 0.005) {
        bounceRef.current *= Math.exp(-10 * delta);
        const pulse = Math.sin(bounceRef.current * Math.PI * 1.4) * bounceRef.current * 0.055;
        parts.root.scale.set(1 + pulse, 1 - pulse * 0.7, 1 + pulse);
      } else if (parts.root.scale.x !== 1 || parts.root.scale.y !== 1) {
        parts.root.scale.set(1, 1, 1);
      }

      // Celebration spin jump
      if (spin.active) {
        const step = delta * SPIN_SPEED;
        spin.angle += step;
        target.y += step;
        parts.root.rotation.y += step;
        y += Math.abs(Math.sin(spin.angle)) * JUMP_HEIGHT;
        if (spin.angle >= Math.PI * 2) spin.active = false;
      } else if (autoRotateRef.current && !isDraggingRef.current) {
        target.y += delta * AUTO_ROTATE_SPEED;
      }

      // Smoothly chase target rotation
      const k = 1 - Math.exp(-DAMPING * delta);
      parts.root.rotation.y += (target.y - parts.root.rotation.y) * k;
      parts.root.rotation.x += (target.x - parts.root.rotation.x) * k;
      parts.root.position.y = y;

      // Smoothly chase target camera zoom & vertical center
      const ck = 1 - Math.exp(-6.5 * delta);
      camCurrentRef.current.zoom += (camTargetRef.current.zoom - camCurrentRef.current.zoom) * ck;
      camCurrentRef.current.centerY += (camTargetRef.current.centerY - camCurrentRef.current.centerY) * ck;
      const dist = baseDist * camCurrentRef.current.zoom;
      const elev = CAMERA_ELEVATION * Math.min(1, camCurrentRef.current.zoom);
      camera.position.set(0, camCurrentRef.current.centerY + elev, dist);
      camera.lookAt(0, camCurrentRef.current.centerY, 0);

      renderer.render(scene, camera);
    };
    animate();

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      computeBaseDist(w, h);
    });
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      envTarget.dispose();
      disposeObject(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
      partsRef.current = null;
      sceneRef.current = null;
      rimLightRef.current = null;
      underLightRef.current = null;
      ambientLightRef.current = null;
      keyLightRef.current = null;
    };
  }, []);

  /* ── B. React to studio backdrop lighting mood ── */
  useEffect(() => {
    if (ambientLightRef.current) ambientLightRef.current.intensity = currentTheme.ambient;
    if (keyLightRef.current) keyLightRef.current.color.setHex(currentTheme.key);
    if (sceneRef.current) sceneRef.current.environmentIntensity = currentTheme.env;
  }, [currentTheme]);

  /* ── C. React to config changes cleanly (slice by slice) ── */
  useEffect(() => {
    const p = partsRef.current;
    if (!p) return;
    p.skinMat.color.set(config.skin);
    p.noseMat.color.copy(getShadedSkinColor(config.skin, 0.14));
    p.toneMat.color.set(config.tone);
    p.outfitMat.color.set(config.outfitColor || DEFAULT_OUTFIT_COLOR);
    p.ringMat.color.set(config.tone);
    p.ringMat.emissive.set(config.tone);
    p.eyeMat.color.set(config.eyesColor || DEFAULT_EYE_COLOR);
    if (p.floorGlowMat) p.floorGlowMat.color.set(config.tone);
    if (rimLightRef.current) rimLightRef.current.color.set(config.tone);
    if (underLightRef.current) underLightRef.current.color.set(config.tone);
  }, [config.skin, config.tone, config.outfitColor, config.eyesColor]);

  useEffect(() => {
    const p = partsRef.current;
    if (!p || !hasMountedRef.current) return;
    updateAvatarHeadShape(p, configRef.current);
    triggerBounce();
  }, [config.headShape, config.chinStyle]);

  useEffect(() => {
    const p = partsRef.current;
    if (!p) return;
    const { leftArm, rightArm } = buildOutfit(
      p.bodyGroup,
      config.clothingStyle || 'hoodie',
      p.outfitMat,
      p.toneMat,
      p.ringMat,
      p.skinMat
    );
    p.leftArm = leftArm;
    p.rightArm = rightArm;
    if (hasMountedRef.current) triggerBounce();
  }, [config.clothingStyle]);

  useEffect(() => {
    const p = partsRef.current;
    if (!p) return;
    buildExpression(
      p.expression,
      config.expression || 'happy',
      config.hairColor,
      config.noseStyle || 'button',
      config.eyebrowStyle || 'arched',
      p.noseMat,
      p.skinMat
    );
    if (hasMountedRef.current) triggerBounce();
  }, [config.expression, config.hairColor, config.noseStyle, config.eyebrowStyle]);

  useEffect(() => {
    const p = partsRef.current;
    if (!p) return;
    buildHair(p.hair, config.hairStyle, config.hairColor, config.tone);
    if (hasMountedRef.current) triggerBounce();
  }, [config.hairStyle, config.hairColor, config.tone]);

  useEffect(() => {
    const p = partsRef.current;
    if (!p) return;
    buildAccessory(p.accessory, config.accessory || 'none', config.tone, config.outfitColor || DEFAULT_OUTFIT_COLOR);
    if (hasMountedRef.current) triggerBounce();
  }, [config.accessory, config.tone, config.outfitColor]);

  useEffect(() => {
    const p = partsRef.current;
    if (!p) return;
    buildBackGear(p.backGear, config.backGear || 'none', config.tone);
    if (hasMountedRef.current) triggerBounce();
  }, [config.backGear, config.tone]);

  useEffect(() => {
    const p = partsRef.current;
    if (!p) return;
    buildAuraEffect(p.aura, config.auraEffect || 'ring', config.tone);
    hasMountedRef.current = true;
  }, [config.auraEffect, config.tone]);

  /* ── D. Drag to rotate + hover gaze + non-passive wheel & pinch zoom ── */
  const applyZoomDelta = (delta: number) => {
    const nextZoom = THREE.MathUtils.clamp(
      camTargetRef.current.zoom + delta,
      0.46,
      1.45
    );
    camTargetRef.current.zoom = nextZoom;
    // Gently aim camera toward face as user zooms close
    const faceBlend = THREE.MathUtils.clamp((0.88 - nextZoom) / 0.4, 0, 1);
    camTargetRef.current.centerY = THREE.MathUtils.lerp(FRAME_CENTER_Y, 0.68, faceBlend);
  };

  useEffect(() => {
    const studio = studioRef.current;
    if (!studio) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      applyZoomDelta(e.deltaY * 0.0012);
    };

    const getTouchDist = (t: TouchList) => {
      const dx = t[0].clientX - t[1].clientX;
      const dy = t[0].clientY - t[1].clientY;
      return Math.hypot(dx, dy);
    };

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
      if (e.touches.length < 2) {
        isPinchingRef.current = false;
      }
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
    spinRef.current = { active: true, angle: 0 };
  };

  const triggerWave = () => {
    if (waveRef.current.active) return;
    waveRef.current = { active: true, time: 0 };
    rotationTargetRef.current.y = Math.round(rotationTargetRef.current.y / (Math.PI * 2)) * (Math.PI * 2);
  };

  // External reaction triggers (e.g. wave when a new message arrives)
  const prevWaveSignalRef = useRef(waveSignal);
  useEffect(() => {
    if (waveSignal > prevWaveSignalRef.current) {
      waveRef.current = { active: true, time: 0 };
      rotationTargetRef.current.y =
        Math.round(rotationTargetRef.current.y / (Math.PI * 2)) * (Math.PI * 2);
    }
    prevWaveSignalRef.current = waveSignal;
  }, [waveSignal]);

  const prevCelebrateSignalRef = useRef(celebrateSignal);
  useEffect(() => {
    if (celebrateSignal > prevCelebrateSignalRef.current && !spinRef.current.active) {
      spinRef.current = { active: true, angle: 0 };
    }
    prevCelebrateSignalRef.current = celebrateSignal;
  }, [celebrateSignal]);

  const cycleStudioTheme = () => {
    setStudioIdx((idx) => (idx + 1) % STUDIO_THEMES.length);
  };

  return (
    <div
      ref={studioRef}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: compact ? 165 : 170,
        borderRadius: 24,
        overflow: 'hidden',
        background: currentTheme.bg,
        border: '1px solid var(--line)',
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
      {/* Subtle studio grid horizon effect */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            currentTheme.id === 'studio'
              ? 'linear-gradient(rgba(15,23,42,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(15,23,42,0.06) 1px, transparent 1px)'
              : 'linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
          pointerEvents: 'none',
        }}
      />

      {/* Three.js canvas */}
      <div ref={containerRef} style={{ position: 'absolute', inset: 0, touchAction: 'none', overscrollBehavior: 'contain' }} />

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

      {/* Top-right studio backdrop toggle */}
      {!compact && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          style={{ position: 'absolute', top: 12, right: 12, display: 'flex', gap: 6, pointerEvents: 'auto' }}
        >
          <button
            type="button"
            className="avatar-studio-theme-btn"
            onClick={cycleStudioTheme}
            title="Switch Studio Lighting & Backdrop"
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
        </div>
      )}

      {/* Bottom control dock + non-overlapping centered hint */}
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
                background: 'rgba(7, 25, 34, 0.86)',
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
                  transition: 'background 0.2s ease',
                  flexShrink: 0,
                }}
              >
                <FiRotateCw />
              </button>

              <button
                type="button"
                className="avatar-dock-text-btn"
                onClick={() => applyCameraPreset(camPreset === 'face' ? 'full' : 'face')}
                title="Zoom Face Close-Up"
                style={{
                  background: camPreset === 'face' ? `${config.tone}33` : 'transparent',
                  color: camPreset === 'face' ? config.tone : '#fff',
                  border: camPreset === 'face' ? `1px solid ${config.tone}66` : '1px solid transparent',
                  borderRadius: 20,
                  padding: '0 9px',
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
                <FiEye style={{ fontSize: 12.5 }} />
                {!compact && <span className="avatar-dock-label">Face</span>}
              </button>

              <button
                type="button"
                className="avatar-dock-text-btn"
                onClick={() => applyCameraPreset(camPreset === 'back' ? 'full' : 'back')}
                title="Inspect Back Gear"
                style={{
                  background: camPreset === 'back' ? `${config.tone}33` : 'transparent',
                  color: camPreset === 'back' ? config.tone : '#fff',
                  border: camPreset === 'back' ? `1px solid ${config.tone}66` : '1px solid transparent',
                  borderRadius: 20,
                  padding: '0 9px',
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
                <FiRefreshCw style={{ fontSize: 11.5 }} />
                {!compact && <span className="avatar-dock-label">Back</span>}
              </button>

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
                  padding: '0 9px',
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

              <button
                type="button"
                onClick={triggerCelebrationSpin}
                title="Celebration Spin Jump!"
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
                title="Reset Camera Front Angle"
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
                <FiMaximize2 />
              </button>
            </div>
          )}

          {!compact && (
            <div
              className="hidden-mobile avatar-dock-hint"
              style={{
                color: currentTheme.id === 'studio' ? '#475569' : 'rgba(203, 213, 225, 0.7)',
                pointerEvents: 'none',
              }}
            >
              Drag · Scroll Zoom · Double-Click
            </div>
          )}
        </div>
      )}
    </div>
  );
}
