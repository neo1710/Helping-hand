'use client';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { FiBarChart2, FiAward, FiTarget } from 'react-icons/fi';

interface HeroShowcaseProps {
  accentColor?: string;
}

export default function HeroShowcase({ accentColor = '#06b6d4' }: HeroShowcaseProps) {
  const [isNarrow, setIsNarrow] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 559px)');
    const sync = () => setIsNarrow(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const badgeBaseStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: isNarrow ? 6 : 10,
    padding: isNarrow ? '8px 9px' : '10px 14px',
    borderRadius: isNarrow ? 13 : 16,
    background: 'var(--surface-glass)',
    backdropFilter: 'blur(14px)',
    WebkitBackdropFilter: 'blur(14px)',
    boxShadow: '0 12px 28px rgba(2, 10, 14, 0.44)',
    minWidth: 0,
    pointerEvents: 'auto',
    position: isNarrow ? 'relative' : 'absolute',
    zIndex: 6,
  };

  const iconBoxStyle: React.CSSProperties = {
    width: isNarrow ? 26 : 34,
    height: isNarrow ? 26 : 34,
    borderRadius: isNarrow ? 8 : 10,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: isNarrow ? 13 : 16,
    flexShrink: 0,
  };

  const titleStyle: React.CSSProperties = {
    fontSize: isNarrow ? 10.5 : 12,
    fontWeight: 700,
    color: 'var(--ink)',
    whiteSpace: 'nowrap',
    lineHeight: 1.2,
  };

  const subStyle: React.CSSProperties = {
    fontSize: isNarrow ? 9.5 : 10.5,
    fontWeight: 600,
    color: 'var(--ink-muted)',
    whiteSpace: 'nowrap',
    lineHeight: 1.2,
  };

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        maxWidth: 580,
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        gap: isNarrow ? 14 : 0,
      }}
    >
      {/* Visual Stage (fixed aspect ratio, all children explicitly positioned) */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio: '1.18 / 1',
          minHeight: isNarrow ? 230 : 320,
        }}
      >
        {/* Back ambient Ocean Teal glow */}
        <div
          style={{
            position: 'absolute',
            inset: '4%',
            borderRadius: '50%',
            background:
              'radial-gradient(circle at 55% 48%, rgba(14, 165, 233, 0.28) 0%, rgba(20, 184, 166, 0.16) 44%, transparent 74%)',
            filter: 'blur(36px)',
            pointerEvents: 'none',
          }}
        />

        {/* Orbiting neon ring */}
        <svg
          viewBox="0 0 600 500"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            overflow: 'visible',
            zIndex: 1,
          }}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="hh-orbit-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.1" />
              <stop offset="45%" stopColor="#22d3ee" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0.22" />
            </linearGradient>
            <filter id="hh-neon" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="4.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <g transform="rotate(-14 315 292)">
            <ellipse
              cx="315"
              cy="292"
              rx="212"
              ry="64"
              fill="none"
              stroke="url(#hh-orbit-grad)"
              strokeWidth="2.4"
              filter="url(#hh-neon)"
              opacity="0.72"
            />
            <ellipse
              cx="315"
              cy="292"
              rx="176"
              ry="46"
              fill="none"
              stroke="#14b8a6"
              strokeWidth="1.1"
              strokeDasharray="6 10"
              opacity="0.45"
            />
          </g>
          <circle cx="96" cy="96" r="2.2" fill="#38bdf8" opacity="0.7" />
          <circle cx="485" cy="70" r="1.8" fill="#5eead4" opacity="0.8" />
          <circle cx="525" cy="215" r="2" fill="#22d3ee" opacity="0.6" />
          <circle cx="62" cy="360" r="1.8" fill="#2dd4bf" opacity="0.6" />
          <circle cx="170" cy="52" r="1.5" fill="#7dd3fc" opacity="0.55" />
        </svg>

        {/* Tilted Holographic Glass Analytics Screen */}
        <motion.div
          initial={{ opacity: 0, y: 18, transformPerspective: 900, rotateY: -12, rotateX: 4 }}
          animate={{ opacity: 1, y: 0, transformPerspective: 900, rotateY: -9, rotateX: 4 }}
          transition={{ duration: 0.75, ease: 'easeOut' }}
          style={{
            position: 'absolute',
            left: '6%',
            top: '9%',
            width: '68%',
            height: '58%',
            borderRadius: 22,
            background: 'linear-gradient(155deg, rgba(10, 38, 50, 0.84) 0%, rgba(5, 22, 30, 0.72) 100%)',
            border: '1px solid rgba(34, 211, 238, 0.36)',
            boxShadow:
              '0 24px 60px rgba(2, 12, 18, 0.55), inset 0 1px 0 rgba(165, 243, 252, 0.25), 0 0 36px rgba(6, 182, 212, 0.2)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            overflow: 'hidden',
            padding: isNarrow ? '11px 12px' : '16px 18px',
            display: 'flex',
            flexDirection: 'column',
            zIndex: 2,
          }}
        >
          {/* Screen inner top bar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 8,
            }}
          >
            <div style={{ display: 'flex', gap: 5 }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#38bdf8', opacity: 0.9 }} />
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#22d3ee', opacity: 0.7 }} />
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#2dd4bf', opacity: 0.55 }} />
            </div>
            <span
              style={{
                fontSize: isNarrow ? 9 : 10,
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'rgba(165, 243, 252, 0.84)',
              }}
            >
              Live Progress
            </span>
          </div>

          {/* Animated Growth Curve SVG */}
          <svg
            viewBox="0 0 340 165"
            style={{ width: '100%', flex: 1, overflow: 'visible' }}
            aria-label="Animated growth chart"
          >
            <defs>
              <linearGradient id="hh-chart-line" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#0ea5e9" />
                <stop offset="55%" stopColor="#22d3ee" />
                <stop offset="100%" stopColor="#2dd4bf" />
              </linearGradient>
              <linearGradient id="hh-chart-area" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#041016" stopOpacity="0" />
              </linearGradient>
              <filter id="hh-line-glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {[32, 68, 104, 140].map((y) => (
              <line
                key={y}
                x1="12"
                y1={y}
                x2="328"
                y2={y}
                stroke="rgba(148, 210, 226, 0.12)"
                strokeDasharray="3 5"
                strokeWidth="1"
              />
            ))}

            <motion.path
              d="M20 132 L78 106 L132 114 L188 74 L244 82 L308 26 L308 148 L20 148 Z"
              fill="url(#hh-chart-area)"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1, delay: 0.4 }}
            />

            <motion.path
              d="M20 132 L78 106 L132 114 L188 74 L244 82 L308 26"
              fill="none"
              stroke="url(#hh-chart-line)"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              filter="url(#hh-line-glow)"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.35, delay: 0.2, ease: 'easeInOut' }}
            />

            {[
              [20, 132],
              [78, 106],
              [132, 114],
              [188, 74],
              [244, 82],
              [308, 26],
            ].map(([cx, cy], idx) => (
              <motion.g
                key={idx}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.35 + idx * 0.14, duration: 0.32 }}
              >
                <circle cx={cx} cy={cy} r={idx === 5 ? 9 : 6} fill="#22d3ee" opacity="0.22" />
                <circle cx={cx} cy={cy} r={idx === 5 ? 4.8 : 3.4} fill={idx === 5 ? '#a5f3fc' : '#22d3ee'} />
              </motion.g>
            ))}
          </svg>

          {/* Bottom mini milestone progress bar */}
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6 }}>
            <div style={{ flex: 1, height: 4, borderRadius: 99, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
              <motion.div
                initial={{ width: '10%' }}
                animate={{ width: '78%' }}
                transition={{ duration: 1.15, delay: 0.45, ease: 'easeOut' }}
                style={{
                  height: '100%',
                  borderRadius: 99,
                  background: 'linear-gradient(90deg, #0ea5e9, #2dd4bf)',
                }}
              />
            </div>
            <span style={{ fontSize: 10.5, fontWeight: 700, color: '#5eead4' }}>78%</span>
          </div>
        </motion.div>

        {/* Glowing Holographic Pedestal */}
        <div
          style={{
            position: 'absolute',
            bottom: '6%',
            right: '18%',
            width: '39%',
            aspectRatio: '2.5 / 1',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            zIndex: 3,
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              background:
                'radial-gradient(ellipse at center, rgba(34, 211, 238, 0.58) 0%, rgba(14, 165, 233, 0.34) 44%, transparent 74%)',
              filter: 'blur(12px)',
            }}
          />
          <div
            style={{
              width: '100%',
              height: '100%',
              borderRadius: '50%',
              background:
                'radial-gradient(ellipse at 50% 42%, #0c394a 0%, #07202b 62%, #04131a 100%)',
              border: '2px solid rgba(56, 189, 248, 0.72)',
              boxShadow:
                '0 0 28px rgba(6, 182, 212, 0.65), inset 0 0 18px rgba(45, 212, 191, 0.35)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              width: '72%',
              height: '62%',
              borderRadius: '50%',
              border: '1.5px solid rgba(94, 234, 212, 0.6)',
              boxShadow: '0 0 16px rgba(34, 211, 238, 0.45)',
            }}
          />
        </div>

        {/* Companion Robot standing on the pedestal */}
        <motion.div
          animate={{ y: [0, -7, 0] }}
          transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
          style={{
            position: 'absolute',
            bottom: '13%',
            right: '21%',
            width: '32%',
            maxWidth: 178,
            zIndex: 4,
            pointerEvents: 'none',
            filter: 'drop-shadow(0 16px 26px rgba(2, 12, 18, 0.6))',
          }}
        >
          <svg viewBox="0 0 180 215" style={{ width: '100%', height: 'auto', display: 'block' }} aria-label="Helping Hand companion">
            <defs>
              <linearGradient id="bot-shell" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#e0f7fa" />
                <stop offset="48%" stopColor="#67e8f9" />
                <stop offset="100%" stopColor="#0891b2" />
              </linearGradient>
              <linearGradient id="bot-belly" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#0ea5e9" />
                <stop offset="100%" stopColor="#0d9488" />
              </linearGradient>
              <linearGradient id="bot-visor" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#071a24" />
                <stop offset="100%" stopColor="#030d12" />
              </linearGradient>
              <radialGradient id="bot-eye" cx="50%" cy="45%" r="55%">
                <stop offset="0%" stopColor="#ecfeff" />
                <stop offset="55%" stopColor="#22d3ee" />
                <stop offset="100%" stopColor="#0891b2" />
              </radialGradient>
              <filter id="bot-glow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="2.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <g transform="rotate(-38 56 118)">
              <rect x="20" y="109" width="40" height="17" rx="8.5" fill="url(#bot-shell)" />
              <circle cx="20" cy="117.5" r="8.5" fill="#bae6fd" />
            </g>

            <g transform="rotate(20 124 120)">
              <rect x="116" y="111" width="38" height="16.5" rx="8.25" fill="url(#bot-shell)" />
              <circle cx="154" cy="119" r="8.2" fill="#22d3ee" />
            </g>

            <rect x="65" y="160" width="21" height="34" rx="10" fill="url(#bot-shell)" />
            <rect x="96" y="160" width="21" height="34" rx="10" fill="url(#bot-shell)" />
            <ellipse cx="75.5" cy="194" rx="14" ry="7.5" fill="#0891b2" />
            <ellipse cx="106.5" cy="194" rx="14" ry="7.5" fill="#0d9488" />

            <rect x="52" y="104" width="76" height="66" rx="30" fill="url(#bot-shell)" />
            <rect x="67" y="117" width="46" height="32" rx="14" fill="url(#bot-belly)" opacity="0.92" />
            <rect x="78" y="128" width="24" height="8" rx="4" fill="#a5f3fc" filter="url(#bot-glow)" opacity="0.92" />

            <rect x="33" y="48" width="16" height="30" rx="8" fill="#0ea5e9" />
            <rect x="131" y="48" width="16" height="30" rx="8" fill="#14b8a6" />

            <rect x="44" y="20" width="92" height="80" rx="36" fill="url(#bot-shell)" />
            <ellipse cx="75" cy="34" rx="22" ry="8" fill="#ffffff" opacity="0.45" />

            <rect
              x="57"
              y="38"
              width="66"
              height="44"
              rx="18"
              fill="url(#bot-visor)"
              stroke="rgba(34, 211, 238, 0.35)"
              strokeWidth="1.5"
            />

            <motion.g
              animate={{ scaleY: [1, 1, 0.14, 1, 1] }}
              transition={{ duration: 4.5, repeat: Infinity, times: [0, 0.44, 0.48, 0.52, 1] }}
              style={{ transformOrigin: '90px 58px' }}
            >
              <rect x="70" y="49" width="12" height="17" rx="6" fill="url(#bot-eye)" filter="url(#bot-glow)" />
              <rect x="98" y="49" width="12" height="17" rx="6" fill="url(#bot-eye)" filter="url(#bot-glow)" />
            </motion.g>

            <path
              d="M84 71 Q90 76 96 71"
              fill="none"
              stroke="#67e8f9"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.88"
            />
          </svg>
        </motion.div>
      </div>

      {/* Floating Glass Badges (around stage >= 560px, 3-col strip below < 560px) */}
      <div
        style={
          isNarrow
            ? { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, width: '100%' }
            : { position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 6 }
        }
      >
        <motion.div
          animate={{ y: [0, -5, 0] }}
          transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
          style={{
            ...badgeBaseStyle,
            border: '1px solid rgba(34, 211, 238, 0.32)',
            ...(isNarrow ? {} : { left: '-1%', top: '41%' }),
          }}
        >
          <div
            style={{
              ...iconBoxStyle,
              background: 'rgba(14, 165, 233, 0.16)',
              border: '1px solid rgba(56, 189, 248, 0.35)',
              color: '#38bdf8',
            }}
          >
            <FiBarChart2 />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={titleStyle}>Track</div>
            <div style={subStyle}>Progress</div>
          </div>
        </motion.div>

        <motion.div
          animate={{ y: [0, 5, 0] }}
          transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
          style={{
            ...badgeBaseStyle,
            border: '1px solid rgba(245, 158, 11, 0.34)',
            ...(isNarrow ? {} : { right: '0%', top: '12%' }),
          }}
        >
          <div
            style={{
              ...iconBoxStyle,
              background: 'rgba(245, 158, 11, 0.16)',
              border: '1px solid rgba(251, 191, 36, 0.35)',
              color: '#fbbf24',
            }}
          >
            <FiAward />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={titleStyle}>Achieve</div>
            <div style={subStyle}>More</div>
          </div>
        </motion.div>

        <motion.div
          animate={{ y: [0, -4, 0] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut', delay: 0.9 }}
          style={{
            ...badgeBaseStyle,
            border: '1px solid rgba(45, 212, 191, 0.34)',
            ...(isNarrow ? {} : { right: '0%', bottom: '10%' }),
          }}
        >
          <div
            style={{
              ...iconBoxStyle,
              background: `${accentColor}22`,
              border: '1px solid rgba(45, 212, 191, 0.38)',
              color: '#2dd4bf',
            }}
          >
            <FiTarget />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={titleStyle}>Reach</div>
            <div style={subStyle}>Goals</div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
