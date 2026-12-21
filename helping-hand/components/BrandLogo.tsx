'use client';
import { useId } from 'react';

interface BrandLogoProps {
  iconSize?: number;
  showWordmark?: boolean;
  fontSize?: string;
}

export default function BrandLogo({
  iconSize = 36,
  showWordmark = true,
  fontSize = 'clamp(16px, 3.6vw, 19px)',
}: BrandLogoProps) {
  const uid = useId().replace(/:/g, '');
  const leftId = `hh-logo-left-${uid}`;
  const rightId = `hh-logo-right-${uid}`;
  const sparkId = `hh-logo-spark-${uid}`;

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        userSelect: 'none',
      }}
    >
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: iconSize,
          height: iconSize,
          borderRadius: Math.round(iconSize * 0.28),
          background: 'linear-gradient(145deg, rgba(14, 165, 233, 0.16), rgba(20, 184, 166, 0.14))',
          border: '1px solid var(--brand-border)',
          boxShadow: '0 0 16px var(--neon-glow), inset 0 1px 0 rgba(165, 243, 252, 0.22)',
          flexShrink: 0,
        }}
      >
        <svg
          viewBox="0 0 48 48"
          width={Math.round(iconSize * 0.78)}
          height={Math.round(iconSize * 0.78)}
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={leftId} x1="6" y1="14" x2="24" y2="38" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="60%" stopColor="#06b6d4" />
              <stop offset="100%" stopColor="#0e7490" />
            </linearGradient>
            <linearGradient id={rightId} x1="42" y1="14" x2="24" y2="38" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#5eead4" />
              <stop offset="55%" stopColor="#14b8a6" />
              <stop offset="100%" stopColor="#0d9488" />
            </linearGradient>
            <linearGradient id={sparkId} x1="24" y1="6" x2="24" y2="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#e0f7fa" />
              <stop offset="100%" stopColor="#22d3ee" />
            </linearGradient>
          </defs>

          {/* Left cupped helping hand */}
          <path
            d="M8.5 23.2c0-1.9 1.6-3.1 3.3-2.5 1.3.4 2.1 1.7 2.4 3.4.5 2.7 2 5 4.4 6.6l3.2 2.1c1 .7 1.4 2 .8 3.1-.7 1.2-2.2 1.6-3.4.9l-4.8-2.9c-3.7-2.2-5.9-6.2-5.9-10.7Z"
            fill={`url(#${leftId})`}
          />
          <path
            d="M12.6 15.8c.9-.8 2.4-.5 2.9.6l3 6.8c.4.9-.1 2-1.1 2.3-.9.3-1.9-.2-2.3-1.1l-3-6.5c-.4-.8-.2-1.6.5-2.1Z"
            fill="#7dd3fc"
            opacity="0.9"
          />

          {/* Right cupped helping hand */}
          <path
            d="M39.5 23.2c0-1.9-1.6-3.1-3.3-2.5-1.3.4-2.1 1.7-2.4 3.4-.5 2.7-2 5-4.4 6.6l-3.2 2.1c-1 .7-1.4 2-.8 3.1.7 1.2 2.2 1.6 3.4.9l4.8-2.9c3.7-2.2 5.9-6.2 5.9-10.7Z"
            fill={`url(#${rightId})`}
          />
          <path
            d="M35.4 15.8c-.9-.8-2.4-.5-2.9.6l-3 6.8c-.4.9.1 2 1.1 2.3.9.3 1.9-.2 2.3-1.1l3-6.5c.4-.8.2-1.6-.5-2.1Z"
            fill="#99f6e4"
            opacity="0.92"
          />

          {/* Central upward growth spark */}
          <path
            d="M24 7.5c.6 3.2 1.8 4.4 5 5-3.2.6-4.4 1.8-5 5-.6-3.2-1.8-4.4-5-5 3.2-.6 4.4-1.8 5-5Z"
            fill={`url(#${sparkId})`}
          />
          {/* Subtle base arc linking both hands */}
          <path
            d="M17.5 36.2c2 1.7 4.2 2.5 6.5 2.5s4.5-.8 6.5-2.5"
            stroke="#22d3ee"
            strokeWidth="2.1"
            strokeLinecap="round"
            opacity="0.7"
          />
        </svg>
      </span>

      {showWordmark && (
        <span
          style={{
            fontWeight: 800,
            fontSize,
            color: 'var(--ink)',
            letterSpacing: '-0.5px',
            lineHeight: 1,
            whiteSpace: 'nowrap',
          }}
        >
          Helping<span className="gradient-text">Hand</span>
        </span>
      )}
    </span>
  );
}
