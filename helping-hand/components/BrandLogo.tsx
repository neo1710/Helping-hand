'use client';

interface BrandLogoProps {
  iconSize?: number;
  showWordmark?: boolean;
  fontSize?: string;
  variant?: 'mark' | 'full';
}

export default function BrandLogo({
  iconSize = 36,
  showWordmark = true,
  fontSize = 'clamp(16px, 3.6vw, 19px)',
  variant = 'mark',
}: BrandLogoProps) {
  if (variant === 'full') {
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          userSelect: 'none',
        }}
      >
        <img
          src="/Logos/Helping%20Hand%20logo%20(dark).png"
          alt="Helping Hand"
          className="hh-logo-dark"
          width={iconSize}
          height={iconSize}
          style={{
            width: iconSize,
            height: iconSize,
            objectFit: 'contain',
          }}
        />
        <img
          src="/Logos/Helping%20Hand%20logo.png"
          alt="Helping Hand"
          className="hh-logo-light"
          width={iconSize}
          height={iconSize}
          style={{
            width: iconSize,
            height: iconSize,
            objectFit: 'contain',
          }}
        />
      </span>
    );
  }

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 9,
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
          background: 'var(--surface-raised)',
          border: '1px solid var(--brand-border)',
          boxShadow: '0 0 14px var(--neon-glow), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
          flexShrink: 0,
          overflow: 'hidden',
          padding: 2,
        }}
      >
        <img
          src="/Logos/helping-hand-mark-dark.png"
          alt="Helping Hand logo"
          className="hh-logo-dark"
          width={iconSize}
          height={iconSize}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
          }}
        />
        <img
          src="/Logos/helping-hand-mark-light.png"
          alt="Helping Hand logo"
          className="hh-logo-light"
          width={iconSize}
          height={iconSize}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
          }}
        />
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
