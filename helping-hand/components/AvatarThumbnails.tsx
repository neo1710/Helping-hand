'use client';

/** Crisp stylized SVG visual silhouettes for Body, Face, Hair, Tops, Bottoms, Outfits & Shoes. */
export function BodySilhouetteIcon({
  id,
  color = 'currentColor',
  size = 38,
}: {
  id: string;
  color?: string;
  size?: number;
}) {
  // Subtle distinct shoulder / waist / hip ratios matching AvatarAnatomy.ts
  const shapes: Record<string, { sw: number; ww: number; hw: number; h: number }> = {
    classic:  { sw: 10, ww: 7.5, hw: 9,   h: 36 },
    female:   { sw: 8.5, ww: 5.5, hw: 10.5, h: 35 },
    male:     { sw: 12, ww: 8.5, hw: 8.5, h: 37 },
    slim:     { sw: 8,  ww: 6,   hw: 7.5, h: 38 },
    athletic: { sw: 11.5, ww: 6.8, hw: 8.5, h: 37 },
    broad:    { sw: 13, ww: 10,  hw: 10,  h: 37 },
    tapered:  { sw: 12.2, ww: 6.4, hw: 8, h: 37 },
    curvy:    { sw: 8.5, ww: 5.8, hw: 12, h: 35 },
    petite:   { sw: 7.6, ww: 5.4, hw: 8.6, h: 31 },
    fuller:   { sw: 11, ww: 11.2, hw: 11.6, h: 36 },
  };
  const s = shapes[id] || shapes.classic;
  const cx = 20;
  const headY = 42 - s.h;
  const topY = headY + 6;
  const waistY = topY + (s.h - 14) * 0.56;
  const hipY = topY + (s.h - 14);
  return (
    <svg width={size} height={size} viewBox="0 0 40 44" aria-hidden="true">
      <circle cx={cx} cy={headY} r="4.2" fill={color} opacity="0.92" />
      <path
        d={`M ${cx - s.sw} ${topY + 2} Q ${cx} ${topY - 1} ${cx + s.sw} ${topY + 2} L ${cx + s.ww} ${waistY} L ${cx + s.hw} ${hipY} L ${cx + s.hw * 0.56} 41 L ${cx + 2} 41 L ${cx + 1.4} ${hipY + 3} L ${cx - 1.4} ${hipY + 3} L ${cx - 2} 41 L ${cx - s.hw * 0.56} 41 L ${cx - s.hw} ${hipY} L ${cx - s.ww} ${waistY} Z`}
        fill={color}
        opacity="0.86"
      />
    </svg>
  );
}

export function FaceSilhouetteIcon({
  id,
  color = 'currentColor',
  size = 34,
}: {
  id: string;
  color?: string;
  size?: number;
}) {
  const paths: Record<string, string> = {
    oval:     'M20 4 C29 4 32 13 31 22 C30 31 25 36 20 36 C15 36 10 31 9 22 C8 13 11 4 20 4 Z',
    round:    'M20 6 C30 6 34 13 34 21 C34 30 28 35 20 35 C12 35 6 30 6 21 C6 13 10 6 20 6 Z',
    heart:    'M20 4 C31 4 34 12 32 20 C30 28 24 35 20 36 C16 35 10 28 8 20 C6 12 9 4 20 4 Z',
    diamond:  'M20 4 C26 4 33 14 33 20 C33 25 25 35 20 36 C15 35 7 25 7 20 C7 14 14 4 20 4 Z',
    square:   'M11 6 H29 Q33 6 33 12 V26 Q33 34 25 35 H15 Q7 34 7 26 V12 Q7 6 11 6 Z',
    chiseled: 'M12 5 H28 L33 15 L31 27 L24 35 H16 L9 27 L7 15 Z',
  };
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <path d={paths[id] || paths.oval} fill={color} opacity="0.22" stroke={color} strokeWidth="2" />
      <circle cx="15" cy="18" r="1.6" fill={color} />
      <circle cx="25" cy="18" r="1.6" fill={color} />
      <path d="M16 26 Q20 29 24 26" fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function GarmentThumbIcon({
  category,
  id,
  color = 'currentColor',
  accent = '#22d3ee',
  size = 32,
}: {
  category: 'top' | 'bottom' | 'outfit' | 'shoe' | 'hair';
  id: string;
  color?: string;
  accent?: string;
  size?: number;
}) {
  if (category === 'shoe') {
    const isBoot = id.includes('boot');
    const isFlat = id === 'flats';
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
        {isBoot ? (
          <path d="M9 8 H19 V21 L29 24 V29 H8 V10 Z" fill={color} opacity="0.22" stroke={color} strokeWidth="2" strokeLinejoin="round" />
        ) : isFlat ? (
          <path d="M6 23 Q14 27 29 24 Q30 28 26 29 H8 Q5 29 6 23 Z" fill={color} opacity="0.22" stroke={color} strokeWidth="2" />
        ) : (
          <path d="M7 18 H17 L21 22 H29 V29 H7 Z" fill={color} opacity="0.22" stroke={color} strokeWidth="2" strokeLinejoin="round" />
        )}
        <line x1="7" y1="27" x2="29" y2="27" stroke={accent} strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (category === 'bottom') {
    const isSkirt = id.includes('skirt') || id === 'pleated' || id === 'tiered';
    const isShort = id === 'shorts';
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
        {isSkirt ? (
          <path d="M11 7 H25 L31 29 H5 Z" fill={color} opacity="0.24" stroke={color} strokeWidth="2" strokeLinejoin="round" />
        ) : isShort ? (
          <path d="M9 8 H27 L28 22 H20 L18 16 L16 22 H8 Z" fill={color} opacity="0.24" stroke={color} strokeWidth="2" strokeLinejoin="round" />
        ) : (
          <path d="M10 6 H26 L28 31 H20 L18 16 L16 31 H8 Z" fill={color} opacity="0.24" stroke={color} strokeWidth="2" strokeLinejoin="round" />
        )}
        <line x1="10" y1="9" x2="26" y2="9" stroke={accent} strokeWidth="2" />
      </svg>
    );
  }
  if (category === 'outfit') {
    const isDress = id.includes('dress') || id.includes('indian') || id.includes('mage');
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
        {isDress ? (
          <path d="M13 5 H23 L25 14 L31 32 H5 L11 14 Z" fill={color} opacity="0.25" stroke={color} strokeWidth="2" strokeLinejoin="round" />
        ) : (
          <path d="M11 6 H25 L29 12 L25 14 V32 H19 L18 22 L17 32 H11 V14 L7 12 Z" fill={color} opacity="0.25" stroke={color} strokeWidth="2" strokeLinejoin="round" />
        )}
        <circle cx="18" cy="14" r="2" fill={accent} />
      </svg>
    );
  }
  if (category === 'hair') {
    const isLong = ['long', 'waves', 'shoulder', 'dreads', 'braids'].includes(id);
    const isBun = id.includes('bun');
    const isBald = id === 'bald';
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="20" r="8" fill={color} opacity="0.16" stroke={color} strokeWidth="1.6" />
        {!isBald && (
          <path
            d={isLong ? 'M9 28 C8 12 12 8 18 8 C24 8 28 12 27 28 C25 22 24 14 18 14 C12 14 11 22 9 28 Z' : 'M9.5 19 C9.5 11 13 8 18 8 C23 8 26.5 11 26.5 19 C23 15 13 15 9.5 19 Z'}
            fill={accent}
            opacity="0.72"
          />
        )}
        {isBun && <circle cx="18" cy="7.5" r="4" fill={accent} opacity="0.85" />}
      </svg>
    );
  }
  // top
  const isSleeveless = id === 'tank' || id === 'halter' || id === 'vest';
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
      {isSleeveless ? (
        <path d="M12 7 H15 L18 11 L21 7 H24 L25 30 H11 Z" fill={color} opacity="0.24" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      ) : (
        <path d="M11 7 H25 L31 14 L26 19 L24 15 V30 H12 V15 L10 19 L5 14 Z" fill={color} opacity="0.24" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      )}
      <path d="M15 7 Q18 12 21 7" fill="none" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
