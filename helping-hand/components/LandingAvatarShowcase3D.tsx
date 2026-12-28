'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiArrowRight,
  FiChevronLeft,
  FiChevronRight,
  FiSliders,
  FiZap,
  FiShield,
  FiSmile,
} from 'react-icons/fi';
import { HiSparkles } from 'react-icons/hi2';
import Avatar, { AVATAR_CONFIGS, type AvatarConfig } from './Avatar';
import { resolveAvatarConfig } from './Avatar3DModal';
import { Canvas3DSkeleton } from './Skeleton';

const Avatar3DCanvas = dynamic(() => import('./Avatar3DCanvas'), {
  ssr: false,
  loading: () => (
    <Canvas3DSkeleton height="100%" borderRadius={22} label="Summoning 3D companion..." />
  ),
});

const HERO_META: Record<string, { role: string; tagline: string }> = {
  Alex: { role: 'Navigator', tagline: 'Calm, focused, built for steady daily streaks.' },
  Sam: { role: 'Trailblazer', tagline: 'Bold cape, fast stride, ready for big milestones.' },
  Jordan: { role: 'Sky Sage', tagline: 'Radiant halo & spirit orbs guide every checkpoint.' },
  Taylor: { role: 'Beat Runner', tagline: 'High-energy rhythm to power through tough goals.' },
  Morgan: { role: 'Holo Knight', tagline: 'Cyber armor & wings soaring straight to the summit.' },
  Casey: { role: 'Explorer', tagline: 'Packed for long quests and curious daily habits.' },
};

const ORBIT_SPARKS = [
  { x: 14, y: 22, s: 5, d: 3.4 },
  { x: 86, y: 18, s: 4, d: 4.1 },
  { x: 18, y: 76, s: 4, d: 3.8 },
  { x: 84, y: 74, s: 6, d: 4.5 },
  { x: 50, y: 10, s: 3.5, d: 3.2 },
  { x: 76, y: 44, s: 3.5, d: 4.7 },
];

export default function LandingAvatarShowcase3D() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [waveSignal, setWaveSignal] = useState(0);
  const [celebrateSignal, setCelebrateSignal] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const stageRef = useRef<HTMLDivElement>(null);

  const selectedRaw = AVATAR_CONFIGS[selectedIndex] || AVATAR_CONFIGS[0];
  const activeAvatar: AvatarConfig = resolveAvatarConfig(selectedRaw, selectedRaw.name);
  const meta = HERO_META[selectedRaw.name] || {
    role: 'Companion',
    tagline: 'Your custom 3D hero on every milestone journey.',
  };

  const selectHero = (idx: number) => {
    const next = (idx + AVATAR_CONFIGS.length) % AVATAR_CONFIGS.length;
    setSelectedIndex(next);
    setWaveSignal((n) => n + 1);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: -py * 7, y: px * 9 });
  };

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  const formatLabel = (val?: string) => {
    if (!val || val === 'none') return 'Clean';
    return val.charAt(0).toUpperCase() + val.slice(1);
  };

  const traits = [
    { icon: FiShield, label: 'Outfit', value: formatLabel(activeAvatar.clothingStyle) },
    { icon: FiSmile, label: 'Gear', value: activeAvatar.backGear && activeAvatar.backGear !== 'none' ? formatLabel(activeAvatar.backGear) : formatLabel(activeAvatar.accessory) },
    { icon: FiZap, label: 'Aura', value: formatLabel(activeAvatar.auraEffect) },
  ];

  return (
    <div className="hh-avatar3d-showcase">
      {/* ── LEFT: Interactive 3D Holographic Stage ── */}
      <div
        ref={stageRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className="hh-avatar3d-stage-outer"
        style={{
          transform: `perspective(1200px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
          borderColor: `${activeAvatar.tone}55`,
          boxShadow: `0 22px 60px rgba(2, 10, 14, 0.55), 0 0 42px ${activeAvatar.tone}2b`,
        }}
      >
        {/* Dynamic aura radial glow */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background: `radial-gradient(circle at 50% 45%, ${activeAvatar.tone}2d 0%, transparent 62%)`,
            pointerEvents: 'none',
            transition: 'background 0.45s ease',
            zIndex: 0,
          }}
        />

        {/* Animated rotating holographic orbital rings */}
        <div className="hh-avatar3d-orbit hh-avatar3d-orbit-a" style={{ borderColor: `${activeAvatar.tone}38` }} aria-hidden="true" />
        <div className="hh-avatar3d-orbit hh-avatar3d-orbit-b" style={{ borderColor: `${activeAvatar.tone}26` }} aria-hidden="true" />

        {/* Ambient rising aura sparks */}
        {ORBIT_SPARKS.map((sp, i) => (
          <motion.span
            key={i}
            aria-hidden="true"
            animate={{
              y: [0, -14, 0],
              opacity: [0.25, 0.9, 0.25],
              scale: [0.9, 1.2, 0.9],
            }}
            transition={{ duration: sp.d, repeat: Infinity, ease: 'easeInOut', delay: i * 0.35 }}
            style={{
              position: 'absolute',
              left: `${sp.x}%`,
              top: `${sp.y}%`,
              width: sp.s,
              height: sp.s,
              borderRadius: '50%',
              background: activeAvatar.tone,
              boxShadow: `0 0 12px ${activeAvatar.tone}`,
              pointerEvents: 'none',
              zIndex: 1,
            }}
          />
        ))}

        {/* Live Interactive Three.js 3D Avatar */}
        <div className="hh-avatar3d-canvas-box">
          <Avatar3DCanvas
            config={activeAvatar}
            compact
            waveSignal={waveSignal}
            celebrateSignal={celebrateSignal}
            badgeLabel={`${activeAvatar.name.toUpperCase()} · ${meta.role.toUpperCase()}`}
          />
        </div>

        {/* Floating Prev / Next Carousel Arrows */}
        <button
          type="button"
          onClick={() => selectHero(selectedIndex - 1)}
          aria-label="Previous companion"
          className="hh-avatar3d-arrow hh-avatar3d-arrow-left"
        >
          <FiChevronLeft />
        </button>
        <button
          type="button"
          onClick={() => selectHero(selectedIndex + 1)}
          aria-label="Next companion"
          className="hh-avatar3d-arrow hh-avatar3d-arrow-right"
        >
          <FiChevronRight />
        </button>

        {/* Bottom Interactive Action Bar */}
        <div className="hh-avatar3d-stage-actions">
          <button
            type="button"
            onClick={() => setWaveSignal((n) => n + 1)}
            className="hh-avatar3d-action-btn"
            style={{ borderColor: `${activeAvatar.tone}55`, color: activeAvatar.tone }}
          >
            <HiSparkles style={{ fontSize: 13 }} />
            <span>Wave</span>
          </button>
          <button
            type="button"
            onClick={() => setCelebrateSignal((n) => n + 1)}
            className="hh-avatar3d-action-btn"
            style={{
              background: `linear-gradient(135deg, ${activeAvatar.tone}, #0891b2)`,
              borderColor: 'transparent',
              color: '#fff',
              boxShadow: `0 4px 14px ${activeAvatar.tone}55`,
            }}
          >
            <FiZap style={{ fontSize: 13 }} />
            <span>Spin Jump</span>
          </button>
        </div>
      </div>

      {/* ── RIGHT: Hero Roster, Live Loadout & CTAs ── */}
      <div className="hh-avatar3d-panel">
        {/* Active Companion Summary */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeAvatar.name}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="hh-avatar3d-bio"
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: 'var(--text-xs)',
                  fontWeight: 800,
                  letterSpacing: '0.07em',
                  textTransform: 'uppercase',
                  padding: '3px 9px',
                  borderRadius: 999,
                  background: `${activeAvatar.tone}22`,
                  color: activeAvatar.tone,
                  border: `1px solid ${activeAvatar.tone}4d`,
                }}
              >
                {meta.role}
              </span>
              <span style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-subtle)', fontWeight: 600 }}>
                {selectedIndex + 1} / {AVATAR_CONFIGS.length} · Drag model to spin 360°
              </span>
            </div>

            <h3 style={{ fontSize: 'var(--text-h2)', fontWeight: 800, color: 'var(--ink)', marginTop: 6, letterSpacing: '-0.02em' }}>
              {activeAvatar.name}
            </h3>
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-muted)', marginTop: 3, lineHeight: 1.45 }}>
              {meta.tagline}
            </p>

            {/* Loadout Trait Pills */}
            <div className="hh-avatar3d-traits">
              {traits.map(({ icon: Icon, label, value }) => (
                <div
                  key={label}
                  className="hh-avatar3d-trait"
                  style={{ borderColor: `${activeAvatar.tone}33` }}
                >
                  <Icon style={{ fontSize: 12, color: activeAvatar.tone, flexShrink: 0 }} />
                  <span style={{ color: 'var(--ink-subtle)' }}>{label}:</span>
                  <strong style={{ color: 'var(--ink)' }}>{value}</strong>
                </div>
              ))}
            </div>
          </motion.div>
        </AnimatePresence>

        {/* 6-Hero Interactive Selector (Grid on Desktop, Smooth Carousel on Mobile) */}
        <div className="hh-avatar3d-roster">
          {AVATAR_CONFIGS.map((av, i) => {
            const isSelected = selectedIndex === i;
            const role = HERO_META[av.name]?.role || 'Hero';
            return (
              <motion.button
                key={av.name}
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => selectHero(i)}
                className={`hh-avatar3d-card${isSelected ? ' is-active' : ''}`}
                style={{
                  borderColor: isSelected ? av.tone : 'var(--line)',
                  boxShadow: isSelected ? `0 8px 24px ${av.tone}33` : 'none',
                }}
              >
                {isSelected && (
                  <motion.span
                    layoutId="landingAvatarActiveBg"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 'inherit',
                      background: `linear-gradient(145deg, ${av.tone}24, transparent 70%)`,
                      pointerEvents: 'none',
                    }}
                  />
                )}

                <span
                  style={{
                    position: 'relative',
                    padding: 2,
                    borderRadius: '50%',
                    background: `linear-gradient(135deg, ${av.tone}, ${av.tone}55)`,
                    boxShadow: isSelected ? `0 0 14px ${av.tone}66` : 'none',
                    flexShrink: 0,
                  }}
                >
                  <Avatar config={av} size={40} />
                </span>
                <span style={{ position: 'relative', textAlign: 'left', minWidth: 0 }}>
                  <span
                    style={{
                      display: 'block',
                      fontSize: 'var(--text-sm)',
                      fontWeight: 800,
                      color: isSelected ? '#fff' : 'var(--ink)',
                      lineHeight: 1.2,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {av.name}
                  </span>
                  <span
                    style={{
                      display: 'block',
                      fontSize: 'var(--text-xs)',
                      fontWeight: 600,
                      color: isSelected ? av.tone : 'var(--ink-muted)',
                      lineHeight: 1.25,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {role}
                  </span>
                </span>
              </motion.button>
            );
          })}
        </div>

        {/* Action CTAs */}
        <div className="hh-avatar3d-ctas">
          <Link
            href="/goals/new"
            style={{
              background: 'var(--brand-gradient)',
              color: '#fff',
              textDecoration: 'none',
              padding: '10px 18px',
              borderRadius: 12,
              fontWeight: 700,
              fontSize: 'var(--text-sm)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 7,
              boxShadow: '0 6px 20px var(--neon-glow)',
              whiteSpace: 'nowrap',
            }}
          >
            <span>Start a Goal With {activeAvatar.name}</span>
            <FiArrowRight style={{ fontSize: 14 }} />
          </Link>
          <Link
            href="/avatar"
            style={{
              background: 'var(--surface-raised)',
              border: '1px solid var(--line-strong)',
              color: 'var(--ink)',
              textDecoration: 'none',
              padding: '10px 16px',
              borderRadius: 12,
              fontWeight: 700,
              fontSize: 'var(--text-sm)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              whiteSpace: 'nowrap',
            }}
          >
            <FiSliders style={{ fontSize: 13.5, color: activeAvatar.tone }} />
            <span>3D Studio</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
