'use client';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  FiZap,
  FiBox,
  FiBarChart2,
  FiShield,
  FiPlayCircle,
  FiArrowRight,
  FiTarget,
  FiBookOpen,
  FiCheckSquare,
} from 'react-icons/fi';
import { HiSparkles } from 'react-icons/hi2';
import Navbar from '@/components/Navbar';
import BrandLogo from '@/components/BrandLogo';
import Avatar, { AVATAR_CONFIGS } from '@/components/Avatar';
import HeroShowcase from '@/components/HeroShowcase';

const PARTICLES = [
  { x: 6, y: 20, size: 5, color: '#0ea5e9', duration: 7 },
  { x: 88, y: 14, size: 7, color: '#22d3ee', duration: 9 },
  { x: 74, y: 68, size: 4, color: '#14b8a6', duration: 8 },
  { x: 18, y: 74, size: 6, color: '#06b6d4', duration: 10 },
  { x: 92, y: 76, size: 4, color: '#38bdf8', duration: 6 },
  { x: 48, y: 12, size: 8, color: 'rgba(6, 182, 212, 0.38)', duration: 11 },
  { x: 38, y: 86, size: 5, color: '#10b981', duration: 9 },
];

const FEATURE_STRIP = [
  {
    icon: FiZap,
    title: 'Interactive Tracker',
    desc: 'Visualize your progress',
    color: '#0ea5e9',
    href: '/goals',
  },
  {
    icon: FiBox,
    title: '3D Avatar',
    desc: 'Your companion on the journey',
    color: '#06b6d4',
    href: '/avatar',
  },
  {
    icon: FiBarChart2,
    title: 'Smart Insights',
    desc: 'Get personalized insights',
    color: '#14b8a6',
    href: '/goals',
  },
  {
    icon: FiShield,
    title: 'Stay Motivated',
    desc: 'Achieve more, every day',
    color: '#10b981',
    href: '/goals/new',
  },
];

const FEATURES = [
  {
    icon: FiTarget,
    title: 'Goal Tracker',
    desc: 'Set ambitious targets and watch your custom avatar journey across the interactive 3D roadmap.',
    color: '#0ea5e9',
  },
  {
    icon: FiBookOpen,
    title: 'Learning Hub',
    desc: 'Curated resources and micro-milestones to build skills steadily every single day.',
    color: '#14b8a6',
  },
  {
    icon: FiCheckSquare,
    title: 'Habit Tracker',
    desc: 'Build powerful routines with checkpoints, streaks, reminders, and visual celebration markers.',
    color: '#10b981',
  },
  {
    icon: FiBarChart2,
    title: 'Progress Analytics',
    desc: 'Real-time pace calculation, remaining distance, countdowns, and historical activity timeline.',
    color: '#06b6d4',
  },
];

const STEPS = [
  { num: '01', title: 'Set Your Goal', desc: 'Name your goal, define your target metric, set a deadline, and customize your 3D avatar.' },
  { num: '02', title: 'Log Daily Updates', desc: 'Add daily or weekly progress. Watch your avatar smoothly advance along the Ocean Teal path.' },
  { num: '03', title: 'Reach the Flag', desc: 'Unlock checkpoints, collect rewards, and celebrate crossing the finish line.' },
];

export default function HomePage() {
  const [selectedAvatar, setSelectedAvatar] = useState(0);
  const [isLight, setIsLight] = useState(false);

  useEffect(() => {
    const syncTheme = () => {
      setIsLight(document.documentElement.getAttribute('data-theme') === 'light');
    };
    syncTheme();
    window.addEventListener('theme-change', syncTheme);
    window.addEventListener('storage', syncTheme);
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      window.removeEventListener('theme-change', syncTheme);
      window.removeEventListener('storage', syncTheme);
      observer.disconnect();
    };
  }, []);

  return (
    <div style={{ minHeight: '100vh', background: 'transparent' }}>
      <Navbar />

      {/* ── SPLIT HERO SECTION ── */}
      <section
        style={{
          position: 'relative',
          overflow: 'hidden',
          padding: 'clamp(24px, 4vw, 56px) clamp(14px, 3vw, 28px) clamp(36px, 5vw, 60px)',
        }}
      >
        {/* Ambient Glowing Orbs & Ocean Wave Ribbons */}
        <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
          <motion.div
            animate={{ scale: [1, 1.18, 1], x: [0, 24, 0], y: [0, -24, 0] }}
            transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
            style={{
              position: 'absolute',
              top: '-6%',
              left: '8%',
              width: 520,
              height: 520,
              borderRadius: '50%',
              background: isLight
                ? 'radial-gradient(circle, rgba(2,132,199,0.12) 0%, transparent 70%)'
                : 'radial-gradient(circle, rgba(14,165,233,0.18) 0%, transparent 70%)',
              filter: 'blur(56px)',
            }}
          />
          <motion.div
            animate={{ scale: [1, 1.24, 1], x: [0, -32, 0], y: [0, 20, 0] }}
            transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut', delay: 1.5 }}
            style={{
              position: 'absolute',
              top: '12%',
              right: '4%',
              width: 560,
              height: 560,
              borderRadius: '50%',
              background: isLight
                ? 'radial-gradient(circle, rgba(13,148,136,0.12) 0%, transparent 70%)'
                : 'radial-gradient(circle, rgba(20,184,166,0.2) 0%, transparent 70%)',
              filter: 'blur(60px)',
            }}
          />

          {/* Flowing translucent Ocean Teal wave ribbons */}
          <svg
            viewBox="0 0 1440 320"
            preserveAspectRatio="none"
            style={{
              position: 'absolute',
              bottom: -8,
              left: 0,
              width: '100%',
              height: 'clamp(140px, 24vw, 260px)',
              opacity: isLight ? 0.55 : 0.72,
            }}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="hh-wave-1" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={isLight ? '#0284c7' : '#0284c7'} stopOpacity={isLight ? '0.04' : '0.06'} />
                <stop offset="38%" stopColor={isLight ? '#0891b2' : '#06b6d4'} stopOpacity={isLight ? '0.12' : '0.22'} />
                <stop offset="72%" stopColor={isLight ? '#0d9488' : '#14b8a6'} stopOpacity={isLight ? '0.14' : '0.26'} />
                <stop offset="100%" stopColor={isLight ? '#0284c7' : '#0ea5e9'} stopOpacity={isLight ? '0.05' : '0.08'} />
              </linearGradient>
              <linearGradient id="hh-wave-stroke" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={isLight ? '#0284c7' : '#0ea5e9'} stopOpacity="0.08" />
                <stop offset="50%" stopColor={isLight ? '#0891b2' : '#22d3ee'} stopOpacity={isLight ? '0.4' : '0.65'} />
                <stop offset="100%" stopColor={isLight ? '#0d9488' : '#2dd4bf'} stopOpacity="0.18" />
              </linearGradient>
            </defs>
            <path
              d="M0,190 C260,110 470,275 780,195 C1060,122 1240,225 1440,140 L1440,320 L0,320 Z"
              fill="url(#hh-wave-1)"
            />
            <path
              d="M0,190 C260,110 470,275 780,195 C1060,122 1240,225 1440,140"
              fill="none"
              stroke="url(#hh-wave-stroke)"
              strokeWidth="2"
            />
            <path
              d="M0,245 C320,175 620,305 940,225 C1180,165 1320,235 1440,198 L1440,320 L0,320 Z"
              fill="url(#hh-wave-1)"
              opacity="0.7"
            />
          </svg>

          {/* Subtle particles */}
          {PARTICLES.map((p, i) => (
            <motion.div
              key={i}
              animate={{
                y: [0, -20, 0],
                x: [0, i % 2 === 0 ? 10 : -10, 0],
                opacity: isLight ? [0.18, 0.42, 0.18] : [0.25, 0.72, 0.25],
              }}
              transition={{ duration: p.duration, repeat: Infinity, ease: 'easeInOut', delay: i * 0.45 }}
              style={{
                position: 'absolute',
                left: `${p.x}%`,
                top: `${p.y}%`,
                width: p.size,
                height: p.size,
                borderRadius: '50%',
                background: p.color,
                boxShadow: isLight ? 'none' : `0 0 12px ${p.color}`,
              }}
            />
          ))}
        </div>

        {/* Subtle grid */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage:
              'linear-gradient(var(--line) 1px, transparent 1px), linear-gradient(90deg, var(--line) 1px, transparent 1px)',
            backgroundSize: '64px 64px',
            opacity: isLight ? 0.34 : 0.16,
            pointerEvents: 'none',
          }}
        />

        <div style={{ position: 'relative', maxWidth: 1240, margin: '0 auto', zIndex: 1 }}>
          <div className="hero-split-grid">
            {/* LEFT COLUMN: Copy & CTAs */}
            <div className="hero-copy-col">
              {/* Eyebrow Pill */}
              <motion.div
                initial={{ opacity: 0, y: -14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55 }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  background: 'var(--brand-soft)',
                  border: '1px solid var(--brand-border)',
                  borderRadius: 999,
                  padding: '6px 16px',
                  marginBottom: 22,
                  color: 'var(--brand-hover)',
                  fontSize: 12.5,
                  fontWeight: 700,
                  boxShadow: '0 0 22px var(--neon-glow)',
                  backdropFilter: 'blur(8px)',
                }}
              >
                <HiSparkles style={{ fontSize: 14, color: 'var(--brand)' }} />
                <span>Helping Hand · Personal Growth Platform</span>
              </motion.div>

              {/* Stacked Display Title */}
              <motion.h1
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.08 }}
                style={{
                  fontSize: 'var(--text-display)',
                  fontWeight: 900,
                  lineHeight: 1.03,
                  letterSpacing: '-0.04em',
                  marginBottom: 18,
                  wordBreak: 'break-word',
                }}
              >
                <span style={{ color: 'var(--ink)', display: 'block' }}>Grow</span>
                <span style={{ position: 'relative', display: 'inline-block' }}>
                  <span className="gradient-text">Every Day</span>
                  <svg
                    viewBox="0 0 280 18"
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      bottom: -8,
                      width: '100%',
                      height: 12,
                      pointerEvents: 'none',
                    }}
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="hh-underline" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.3" />
                        <stop offset="50%" stopColor="#22d3ee" stopOpacity="0.9" />
                        <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0.6" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M6 12 Q140 1 274 10"
                      fill="none"
                      stroke="url(#hh-underline)"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </motion.h1>

              {/* Subtitle */}
              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.2 }}
                style={{
                  fontSize: 'clamp(0.92rem, 1.8vw, 1.12rem)',
                  color: 'var(--ink-muted)',
                  maxWidth: 500,
                  marginBottom: 28,
                  lineHeight: 1.6,
                }}
              >
                Set meaningful targets, watch your custom avatar travel the journey map in real time, and achieve more with interactive visual tracking.
              </motion.p>

              {/* CTA Pill Buttons */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.32 }}
                className="hero-cta-row"
              >
                <motion.div whileHover={{ scale: 1.04, y: -2 }} whileTap={{ scale: 0.97 }}>
                  <Link
                    href="/goals/new"
                    style={{
                      background: 'var(--brand-gradient)',
                      color: '#fff',
                      textDecoration: 'none',
                      borderRadius: 999,
                      padding: 'clamp(11px, 2vw, 13px) clamp(18px, 3vw, 26px)',
                      fontWeight: 700,
                      fontSize: 'var(--text-body)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      boxShadow: '0 8px 28px rgba(6, 182, 212, 0.42)',
                      minHeight: 42,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <HiSparkles style={{ fontSize: 17 }} />
                    <span>Create a Goal</span>
                    <FiArrowRight style={{ fontSize: 16 }} />
                  </Link>
                </motion.div>

                <motion.div whileHover={{ scale: 1.04, y: -2 }} whileTap={{ scale: 0.97 }}>
                  <Link
                    href="/goals"
                    style={{
                      background: 'var(--surface-glass)',
                      color: 'var(--ink)',
                      textDecoration: 'none',
                      borderRadius: 999,
                      padding: 'clamp(11px, 2vw, 13px) clamp(16px, 2.8vw, 24px)',
                      fontWeight: 600,
                      fontSize: 'var(--text-body)',
                      border: '1px solid var(--line-strong)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      minHeight: 42,
                      backdropFilter: 'blur(12px)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <FiPlayCircle style={{ fontSize: 17, color: 'var(--brand)' }} />
                    <span>View Goals & Tracker</span>
                  </Link>
                </motion.div>
              </motion.div>
            </div>

            {/* RIGHT COLUMN: Holographic Chart + Pedestal + Companion Robot */}
            <div>
              <HeroShowcase accentColor="#06b6d4" />
            </div>
          </div>

          {/* ── 4-ITEM GLASS FEATURE STRIP BAR (matches mockup) ── */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.38 }}
            style={{
              marginTop: 'clamp(28px, 4vw, 48px)',
              background: 'var(--surface-glass)',
              backdropFilter: 'blur(18px)',
              WebkitBackdropFilter: 'blur(18px)',
              border: '1px solid var(--brand-border)',
              borderRadius: 'var(--card-radius)',
              padding: 'clamp(12px, 2.4vw, 24px) clamp(12px, 2.8vw, 28px)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            <div className="feature-strip-grid">
              {FEATURE_STRIP.map(({ icon: Icon, title, desc, color, href }) => (
                <Link
                  key={title}
                  href={href}
                  style={{
                    textDecoration: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '4px 6px',
                    borderRadius: 12,
                    transition: 'background 0.2s ease, transform 0.2s ease',
                  }}
                >
                  <div
                    style={{
                      width: 'clamp(36px, 6vw, 44px)',
                      height: 'clamp(36px, 6vw, 44px)',
                      borderRadius: 11,
                      background: `${color}1c`,
                      border: `1px solid ${color}4d`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color,
                      fontSize: 'var(--text-h3)',
                      flexShrink: 0,
                      boxShadow: `0 0 18px ${color}24`,
                    }}
                  >
                    <Icon />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 'var(--text-sm)', fontWeight: 700, color: 'var(--ink)', lineHeight: 1.25 }}>
                      {title}
                    </div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)', marginTop: 2, lineHeight: 1.3 }}>
                      {desc}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── CAPABILITIES SECTION ── */}
      <section id="features" style={{ padding: 'clamp(56px, 7vw, 88px) clamp(16px, 3vw, 28px)', maxWidth: 1240, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <p style={{ color: 'var(--brand)', fontWeight: 700, fontSize: 12, letterSpacing: 2, textTransform: 'uppercase', marginBottom: 12 }}>
            POWERFUL CAPABILITIES
          </p>
          <h2 style={{ fontSize: 'var(--text-h1)', fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--ink)' }}>
            Everything built for your <span className="gradient-text">daily growth</span>
          </h2>
          <p style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-body)', maxWidth: 520, margin: '10px auto 0' }}>
            A unified suite designed to keep you inspired, accountable, and focused.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 20 }}>
          {FEATURES.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.45, delay: i * 0.08 }}
              whileHover={{ y: -5, boxShadow: `0 0 28px ${f.color}2b, 0 14px 34px rgba(2,10,14,0.35)` }}
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--line)',
                borderRadius: 'var(--card-radius)',
                padding: 'clamp(18px, 3.2vw, 28px)',
                boxShadow: 'var(--card-shadow)',
              }}
            >
              <div
                style={{
                  width: 'clamp(40px, 6vw, 50px)',
                  height: 'clamp(40px, 6vw, 50px)',
                  borderRadius: 12,
                  background: `${f.color}1a`,
                  border: `1px solid ${f.color}44`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 'clamp(18px, 2.5vw, 22px)',
                  marginBottom: 14,
                  color: f.color,
                }}
              >
                <f.icon />
              </div>
              <h3 style={{ fontWeight: 700, fontSize: 'var(--text-h3)', color: 'var(--ink)', marginBottom: 6 }}>{f.title}</h3>
              <p style={{ color: 'var(--ink-muted)', lineHeight: 1.55, fontSize: 'var(--text-sm)' }}>{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section
        id="how-it-works"
        style={{
          padding: 'clamp(56px, 7vw, 88px) clamp(16px, 3vw, 28px)',
          background: 'var(--surface)',
          borderTop: '1px solid var(--line)',
          borderBottom: '1px solid var(--line)',
        }}
      >
        <div style={{ maxWidth: 1020, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 48 }}>
            <p style={{ color: 'var(--brand)', fontWeight: 700, fontSize: 12, letterSpacing: 2, textTransform: 'uppercase', marginBottom: 12 }}>
              EFFORTLESS WORKFLOW
            </p>
            <h2 style={{ fontSize: 'var(--text-h1)', fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--ink)' }}>
              How your journey <span className="gradient-text">unfolds</span>
            </h2>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 22 }}>
            {STEPS.map((step, i) => (
              <motion.div
                key={step.num}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.45, delay: i * 0.12 }}
                style={{
                  background: 'var(--surface-raised)',
                  border: '1px solid var(--line)',
                  borderRadius: 'var(--card-radius)',
                  padding: 'clamp(18px, 3vw, 28px) clamp(16px, 2.8vw, 24px)',
                }}
              >
                <div
                  style={{
                    width: 'clamp(36px, 5vw, 44px)',
                    height: 'clamp(36px, 5vw, 44px)',
                    borderRadius: 11,
                    background: 'var(--brand-gradient)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    fontSize: 'var(--text-body)',
                    color: '#fff',
                    boxShadow: '0 4px 18px var(--neon-glow)',
                    marginBottom: 14,
                  }}
                >
                  {step.num}
                </div>
                <h3 style={{ fontWeight: 700, fontSize: 'var(--text-h3)', color: 'var(--ink)', marginBottom: 6 }}>{step.title}</h3>
                <p style={{ color: 'var(--ink-muted)', lineHeight: 1.55, fontSize: 'var(--text-sm)' }}>{step.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── AVATAR SHOWCASE ── */}
      <section style={{ padding: 'clamp(56px, 7vw, 88px) clamp(16px, 3vw, 28px)', maxWidth: 1240, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 42 }}>
          <p style={{ color: 'var(--brand)', fontWeight: 700, fontSize: 12, letterSpacing: 2, textTransform: 'uppercase', marginBottom: 12 }}>
            CUSTOM COMPANIONS
          </p>
          <h2 style={{ fontSize: 'var(--text-h1)', fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--ink)' }}>
            Choose your <span className="gradient-text">avatar</span>
          </h2>
          <p style={{ color: 'var(--ink-muted)', marginTop: 10, fontSize: 'var(--text-body)', maxWidth: 520, margin: '10px auto 0' }}>
            Select an avatar that represents you. They travel every step of your journey map.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 'clamp(10px, 2.2vw, 18px)', justifyContent: 'center', flexWrap: 'wrap' }}>
          {AVATAR_CONFIGS.map((av, i) => {
            const isSelected = selectedAvatar === i;
            return (
              <motion.div
                key={i}
                whileHover={{ scale: 1.07, y: -4 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => setSelectedAvatar(i)}
                style={{
                  background: isSelected ? 'var(--brand-soft)' : 'var(--surface)',
                  border: isSelected ? `2px solid ${av.tone}` : '1px solid var(--line)',
                  borderRadius: 'var(--card-radius)',
                  padding: 'clamp(11px, 2.6vw, 20px) clamp(10px, 2.2vw, 18px)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 8,
                  cursor: 'pointer',
                  minWidth: 'clamp(82px, 22vw, 128px)',
                  boxShadow: isSelected ? `0 0 24px ${av.tone}4d` : 'var(--card-shadow)',
                  transition: 'background 0.25s, border-color 0.25s, box-shadow 0.25s',
                }}
              >
                <div
                  style={{
                    padding: 3,
                    borderRadius: '50%',
                    background: `linear-gradient(135deg, ${av.tone}, ${av.tone}66)`,
                    boxShadow: `0 0 16px ${av.tone}44`,
                  }}
                >
                  <Avatar {...av} size={52} />
                </div>
                <div
                  style={{
                    fontSize: 'var(--text-xs)',
                    fontWeight: 700,
                    color: isSelected ? av.tone : 'var(--ink-muted)',
                  }}
                >
                  {av.name || `Avatar ${i + 1}`}
                </div>
              </motion.div>
            );
          })}
        </div>

        <div style={{ textAlign: 'center', marginTop: 34 }}>
          <Link
            href="/goals/new"
            style={{
              color: 'var(--brand)',
              textDecoration: 'none',
              fontWeight: 700,
              fontSize: 'var(--text-body)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <span>Create a goal with your companion</span>
            <FiArrowRight style={{ fontSize: 16 }} />
          </Link>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer
        style={{
          background: 'var(--surface)',
          borderTop: '1px solid var(--line)',
          padding: '32px clamp(16px, 3vw, 28px)',
        }}
      >
        <div
          style={{
            maxWidth: 1240,
            margin: '0 auto',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 20,
          }}
        >
          <BrandLogo iconSize={28} fontSize="var(--text-h3)" />
          <p style={{ color: 'var(--ink-subtle)', fontSize: 'var(--text-xs)' }}>
            © 2026 HelpingHand. Secured with Auth0 & MongoDB.
          </p>
          <div style={{ display: 'flex', gap: 16 }}>
            {['Privacy', 'Security', 'Docs'].map((l) => (
              <span key={l} style={{ color: 'var(--ink-subtle)', fontSize: 'var(--text-xs)' }}>{l}</span>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
