'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { AvatarConfig } from './Avatar';
import { FiRotateCw, FiPlay, FiMaximize2, FiSun } from 'react-icons/fi';
import { HiSparkles } from 'react-icons/hi2';
import {
  buildAvatar,
  buildHair,
  buildAccessory,
  buildOutfit,
  buildBackGear,
  buildAuraEffect,
  buildExpression,
  disposeObject,
  DEFAULT_EYE_COLOR,
  DEFAULT_OUTFIT_COLOR,
  type AvatarParts,
} from './Avatar3DModel';

// Camera framing. Adjusted to show full character, wings/cape, halo, and pedestal cleanly.
const CAMERA_FOV = 38;
const FRAME_HEIGHT = 5.4;
const FRAME_WIDTH = 4.6;
const FRAME_CENTER_Y = 0.05;
const CAMERA_ELEVATION = 0.55;

// Motion
const AUTO_ROTATE_SPEED = 0.65;
const DAMPING = 6.5;
const FLOAT_HEIGHT = 0.055;
const FLOAT_SPEED = 2.0;
const SPIN_SPEED = 9.5;
const JUMP_HEIGHT = 0.45;

// Preview studio backdrops (preview only — does not affect saved avatar)
const STUDIO_THEMES = [
  {
    id: 'cyber',
    label: 'Cyber',
    bg: 'radial-gradient(circle at 50% 42%, rgba(6, 182, 212, 0.2), transparent 65%), radial-gradient(circle at 50% 96%, rgba(139, 92, 246, 0.16), transparent 60%), #050c14',
    ambient: 1.15,
    key: 0xfff7ed,
  },
  {
    id: 'ocean',
    label: 'Ocean',
    bg: 'radial-gradient(circle at 50% 35%, rgba(56, 189, 248, 0.28), transparent 66%), radial-gradient(circle at 50% 100%, rgba(20, 184, 166, 0.24), transparent 60%), #061822',
    ambient: 1.25,
    key: 0xe0f2fe,
  },
  {
    id: 'sunset',
    label: 'Sunset',
    bg: 'radial-gradient(circle at 50% 38%, rgba(244, 63, 94, 0.24), transparent 65%), radial-gradient(circle at 50% 96%, rgba(245, 158, 11, 0.22), transparent 60%), #180c19',
    ambient: 1.2,
    key: 0xffedd5,
  },
  {
    id: 'studio',
    label: 'Light',
    bg: 'radial-gradient(circle at 50% 38%, rgba(255, 255, 255, 0.96), rgba(226, 232, 240, 0.92) 72%)',
    ambient: 1.55,
    key: 0xffffff,
  },
] as const;

interface Avatar3DCanvasProps {
  config: AvatarConfig;
  className?: string;
  autoRotateDefault?: boolean;
  compact?: boolean;
}

export default function Avatar3DCanvas({
  config,
  className = '',
  autoRotateDefault = true,
  compact = false,
}: Avatar3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const partsRef = useRef<AvatarParts | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const underLightRef = useRef<THREE.PointLight | null>(null);
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const expressionRef = useRef<string>(config.expression || 'happy');
  const initialConfigRef = useRef(config);

  const [autoRotate, setAutoRotate] = useState(autoRotateDefault);
  const [studioIdx, setStudioIdx] = useState(0);
  const autoRotateRef = useRef(autoRotateDefault);
  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    expressionRef.current = config.expression || 'happy';
  }, [config.expression]);

  const spinRef = useRef({ active: false, angle: 0 });
  const waveRef = useRef({ active: false, time: 0 });
  const isDraggingRef = useRef(false);
  const previousPointerRef = useRef({ x: 0, y: 0 });
  const rotationTargetRef = useRef({ y: 0, x: 0 });

  const currentTheme = STUDIO_THEMES[studioIdx];

  /* ── A. Build the scene ONCE ───────────────────────────── */
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 420;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(CAMERA_FOV, width / height, 0.1, 100);
    const frameCamera = (w: number, h: number) => {
      const aspect = w / h;
      const tanHalf = Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2));
      const distForHeight = FRAME_HEIGHT / 2 / tanHalf;
      const distForWidth = FRAME_WIDTH / 2 / (tanHalf * aspect);
      camera.aspect = aspect;
      camera.position.set(0, FRAME_CENTER_Y + CAMERA_ELEVATION, Math.max(distForHeight, distForWidth));
      camera.lookAt(0, FRAME_CENTER_Y, 0);
      camera.updateProjectionMatrix();
    };
    frameCamera(width, height);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    /* ── Studio Four-Point + Dynamic Aura Lighting ── */
    const ambient = new THREE.AmbientLight(0xffffff, 1.15);
    scene.add(ambient);
    ambientLightRef.current = ambient;

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.75);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.35);
    keyLight.position.set(3.5, 5, 4.5);
    scene.add(keyLight);
    keyLightRef.current = keyLight;

    const initialCfg = initialConfigRef.current;

    const rimLight = new THREE.DirectionalLight(initialCfg.tone || '#06b6d4', 2.4);
    rimLight.position.set(-3.5, 3, -3.5);
    scene.add(rimLight);
    rimLightRef.current = rimLight;

    const softFill = new THREE.DirectionalLight(0xe2e8f0, 0.75);
    softFill.position.set(-2, -1, 3);
    scene.add(softFill);

    const underLight = new THREE.PointLight(initialCfg.tone || '#06b6d4', 3.0, 6);
    underLight.position.set(0, -1.25, 0.8);
    scene.add(underLight);
    underLightRef.current = underLight;

    /* ── Character ── */
    const parts = buildAvatar(initialCfg);
    scene.add(parts.root);
    partsRef.current = parts;

    /* ── Animation loop ── */
    const clock = new THREE.Clock();
    let frameId = 0;
    let blinkIn = 2.8;
    let blinkLeft = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.1);
      const t = clock.elapsedTime;
      const target = rotationTargetRef.current;

      // Subtle breathing float
      let y = Math.sin(t * FLOAT_SPEED) * FLOAT_HEIGHT;

      // Blink (with slightly relaxed eyelids for 'chill')
      blinkIn -= delta;
      if (blinkIn <= 0) {
        blinkLeft = 0.12;
        blinkIn = 2.8 + Math.random() * 2.6;
      }
      blinkLeft -= delta;
      const openScale = expressionRef.current === 'chill' ? 0.72 : 1;
      const eyeScaleY = blinkLeft > 0 ? 0.12 : openScale;
      parts.eyes.children.forEach((eye) => {
        eye.scale.y = eyeScaleY;
      });

      // Gentle head breathing tilt
      parts.headGroup.rotation.z = Math.sin(t * 1.3) * 0.035;
      parts.headGroup.rotation.x = Math.sin(t * 0.9) * 0.025;

      // Arm idle sway, wave emote, or celebration raise
      const wave = waveRef.current;
      const spin = spinRef.current;
      if (spin.active) {
        parts.leftArm.rotation.z = -2.4;
        parts.rightArm.rotation.z = 2.4;
      } else if (wave.active) {
        wave.time += delta;
        parts.rightArm.rotation.z = 2.2 + Math.sin(wave.time * 14) * 0.35;
        parts.leftArm.rotation.z = Math.sin(t * 2.0) * 0.06;
        if (wave.time > 1.8) {
          wave.active = false;
          wave.time = 0;
        }
      } else {
        parts.leftArm.rotation.z = Math.sin(t * 1.8) * 0.06;
        parts.rightArm.rotation.z = -Math.sin(t * 1.8) * 0.06;
      }

      // Dynamic accessory & back gear micro-animations
      const halo = parts.accessory.getObjectByName('floatingHalo');
      const haloInner = parts.accessory.getObjectByName('floatingHaloInner');
      if (halo) {
        const hy = 1.42 + Math.sin(t * 3.0) * 0.06;
        halo.position.y = hy;
        halo.rotation.z = t * 0.6;
        if (haloInner) {
          haloInner.position.y = hy;
          haloInner.rotation.z = -t * 0.9;
        }
      }

      const wingLeft = parts.backGear.getObjectByName('wingLeft');
      const wingRight = parts.backGear.getObjectByName('wingRight');
      if (wingLeft && wingRight) {
        const flap = Math.sin(t * 3.2) * 0.14;
        wingLeft.rotation.y = flap;
        wingRight.rotation.y = -flap;
      }

      const cape = parts.backGear.getObjectByName('animatedCape');
      if (cape) {
        cape.rotation.x = 0.24 + Math.sin(t * 2.4) * 0.065;
      }

      parts.backGear.children.forEach((child) => {
        if (child.name === 'jetFlame') {
          child.scale.y = 0.8 + Math.sin(t * 22 + child.position.x * 5) * 0.32;
        }
      });

      // Dynamic aura FX animations
      const auraRing1 = parts.aura.getObjectByName('auraRing1');
      const auraRing2 = parts.aura.getObjectByName('auraRing2');
      if (auraRing1) auraRing1.rotation.z = t * 0.85;
      if (auraRing2) auraRing2.rotation.z = -t * 0.65;

      const auraOrbs = parts.aura.getObjectByName('auraOrbs');
      if (auraOrbs) {
        auraOrbs.rotation.y = t * 1.1;
        auraOrbs.children.forEach((orb, idx) => {
          orb.position.y = (idx % 2 === 0 ? 0.35 : -0.45) + Math.sin(t * 2.8 + idx * 1.5) * 0.22;
        });
      }

      const sparkles = parts.aura.getObjectByName('auraSparkles') as THREE.Points | undefined;
      if (sparkles) {
        sparkles.rotation.y = t * 0.25;
        const pos = sparkles.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          let py = pos.getY(i) + delta * 0.52;
          if (py > 2.0) py = -1.35;
          pos.setY(i, py);
        }
        pos.needsUpdate = true;
      }

      const flames = parts.aura.getObjectByName('auraFlames') as THREE.Points | undefined;
      if (flames) {
        flames.rotation.y = t * 0.65;
        const pos = flames.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          let py = pos.getY(i) + delta * 1.05;
          if (py > 1.05) py = -1.35;
          pos.setY(i, py);
        }
        pos.needsUpdate = true;
      }

      const flameRing = parts.aura.getObjectByName('auraFlameRing');
      if (flameRing) {
        const pulse = 1 + Math.sin(t * 6) * 0.05;
        flameRing.scale.set(pulse, pulse, 1);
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

      // Smoothly chase the target rotation
      const k = 1 - Math.exp(-DAMPING * delta);
      parts.root.rotation.y += (target.y - parts.root.rotation.y) * k;
      parts.root.rotation.x += (target.x - parts.root.rotation.x) * k;
      parts.root.position.y = y;

      renderer.render(scene, camera);
    };
    animate();

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      frameCamera(w, h);
    });
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      disposeObject(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
      partsRef.current = null;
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
  }, [currentTheme]);

  /* ── C. React to config changes cleanly (slice by slice) ── */
  useEffect(() => {
    const p = partsRef.current;
    if (!p) return;
    p.skinMat.color.set(config.skin);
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
  }, [config.clothingStyle]);

  useEffect(() => {
    const p = partsRef.current;
    if (!p) return;
    buildExpression(p.expression, config.expression || 'happy', config.hairColor);
  }, [config.expression, config.hairColor]);

  useEffect(() => {
    const p = partsRef.current;
    if (!p) return;
    buildHair(p.hair, config.hairStyle, config.hairColor, config.tone);
  }, [config.hairStyle, config.hairColor, config.tone]);

  useEffect(() => {
    const p = partsRef.current;
    if (!p) return;
    buildAccessory(p.accessory, config.accessory || 'none', config.tone, config.outfitColor || DEFAULT_OUTFIT_COLOR);
  }, [config.accessory, config.tone, config.outfitColor]);

  useEffect(() => {
    const p = partsRef.current;
    if (!p) return;
    buildBackGear(p.backGear, config.backGear || 'none', config.tone);
  }, [config.backGear, config.tone]);

  useEffect(() => {
    const p = partsRef.current;
    if (!p) return;
    buildAuraEffect(p.aura, config.auraEffect || 'ring', config.tone);
  }, [config.auraEffect, config.tone]);

  /* ── D. Drag to rotate ── */
  const handlePointerDown = (clientX: number, clientY: number) => {
    isDraggingRef.current = true;
    previousPointerRef.current = { x: clientX, y: clientY };
  };

  const handlePointerMove = (clientX: number, clientY: number) => {
    if (!isDraggingRef.current) return;
    const dx = clientX - previousPointerRef.current.x;
    const dy = clientY - previousPointerRef.current.y;
    const target = rotationTargetRef.current;
    target.y += dx * 0.012;
    target.x = Math.max(-0.4, Math.min(0.4, target.x + dy * 0.008));
    previousPointerRef.current = { x: clientX, y: clientY };
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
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

  const handleResetView = () => {
    rotationTargetRef.current = { y: 0, x: 0 };
  };

  const cycleStudioTheme = () => {
    setStudioIdx((idx) => (idx + 1) % STUDIO_THEMES.length);
  };

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: compact ? 280 : 340,
        borderRadius: 24,
        overflow: 'hidden',
        background: currentTheme.bg,
        border: '1px solid var(--line)',
        touchAction: 'none',
        userSelect: 'none',
        transition: 'background 0.4s ease',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), var(--card-shadow)',
      }}
      className={className}
      onPointerDown={(e) => handlePointerDown(e.clientX, e.clientY)}
      onPointerMove={(e) => handlePointerMove(e.clientX, e.clientY)}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerUp}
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
      <div ref={containerRef} style={{ position: 'absolute', inset: 0 }} />

      {/* Top-left badge */}
      <div
        style={{
          position: 'absolute',
          top: 14,
          left: 14,
          display: 'flex',
          gap: 8,
          alignItems: 'center',
          pointerEvents: 'none',
        }}
      >
        <span
          style={{
            background: 'rgba(7, 25, 34, 0.78)',
            backdropFilter: 'blur(10px)',
            color: '#eaf6fa',
            fontSize: 11,
            fontWeight: 800,
            padding: '5px 11px',
            borderRadius: 20,
            border: '1px solid rgba(34, 211, 238, 0.28)',
            letterSpacing: '0.06em',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
          }}
        >
          <HiSparkles style={{ color: config.tone, fontSize: 12 }} />
          <span>3D STUDIO</span>
        </span>
      </div>

      {/* Top-right studio backdrop toggle */}
      {!compact && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          style={{ position: 'absolute', top: 14, right: 14, pointerEvents: 'auto' }}
        >
          <button
            type="button"
            onClick={cycleStudioTheme}
            title="Switch Studio Lighting & Backdrop"
            style={{
              background: 'rgba(7, 25, 34, 0.78)',
              backdropFilter: 'blur(10px)',
              color: '#eaf6fa',
              fontSize: 11,
              fontWeight: 700,
              padding: '5px 11px',
              borderRadius: 20,
              border: '1px solid rgba(255, 255, 255, 0.16)',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <FiSun style={{ fontSize: 12, color: '#fbbf24' }} />
            <span>{currentTheme.label}</span>
          </button>
        </div>
      )}

      {/* Bottom control dock */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          bottom: 14,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          gap: 6,
          alignItems: 'center',
          background: 'rgba(7, 25, 34, 0.84)',
          backdropFilter: 'blur(12px)',
          padding: '6px 10px',
          borderRadius: 30,
          border: '1px solid rgba(34, 211, 238, 0.24)',
          boxShadow: '0 8px 24px rgba(2, 10, 14, 0.4)',
          pointerEvents: 'auto',
        }}
      >
        <button
          type="button"
          onClick={() => setAutoRotate((r) => !r)}
          title={autoRotate ? 'Pause Rotation' : 'Enable 360° Auto-Rotate'}
          style={{
            background: autoRotate ? 'var(--brand)' : 'transparent',
            color: '#fff',
            border: 'none',
            borderRadius: '50%',
            width: 34,
            height: 34,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            fontSize: 14,
            transition: 'background 0.2s ease',
          }}
        >
          <FiRotateCw />
        </button>

        <button
          type="button"
          onClick={triggerWave}
          title="Wave Hello!"
          style={{
            background: 'transparent',
            color: '#fff',
            border: 'none',
            borderRadius: 20,
            padding: '0 10px',
            height: 34,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            fontSize: 12,
            fontWeight: 700,
            whiteSpace: 'nowrap',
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
            width: 34,
            height: 34,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            fontSize: 14,
          }}
        >
          <FiPlay />
        </button>

        <button
          type="button"
          onClick={handleResetView}
          title="Reset Camera Front Angle"
          style={{
            background: 'transparent',
            color: '#fff',
            border: 'none',
            borderRadius: '50%',
            width: 34,
            height: 34,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            fontSize: 14,
          }}
        >
          <FiMaximize2 />
        </button>
      </div>

      {/* Helper drag hint */}
      {!compact && (
        <div
          className="hidden-mobile"
          style={{
            position: 'absolute',
            bottom: 18,
            right: 16,
            color: currentTheme.id === 'studio' ? '#475569' : 'var(--ink-muted)',
            fontSize: 11,
            fontWeight: 600,
            pointerEvents: 'none',
          }}
        >
          Drag to spin 360°
        </div>
      )}
    </div>
  );
}
