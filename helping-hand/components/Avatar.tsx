'use client';

// Configuration interface for customizable companions
export type BodyStyleId =
  | 'classic'
  | 'male'
  | 'female'
  | 'slim'
  | 'athletic'
  | 'broad'
  | 'tapered'
  | 'curvy'
  | 'petite'
  | 'fuller'
  | string;

import { dial, type AvatarV4 } from '../lib/avatarConfig';
export interface AvatarConfig extends AvatarV4 {
  name: string;
  tone: string;           // Accent / aura glow color
  skin: string;           // Character skin tone
  hairStyle:
    | 'curtains'
    | 'braids'
    | 'waves'
    | 'short'
    | 'long'
    | 'shoulder'
    | 'bun'
    | 'messy_bun'
    | 'curly'
    | 'short_curly'
    | 'spiky'
    | 'afro'
    | 'ponytail'
    | 'twin_ponytails'
    | 'mohawk'
    | 'dreads'
    | 'bob'
    | 'twinbuns'
    | 'undercut'
    | 'quiff'
    | 'bald'
    | string;
  hairColor: string;
  bodyStyle?: BodyStyleId;
  eyeStyle?: 'round' | 'almond' | 'lash' | 'soft_almond' | 'sharp' | string;
  faceDetail?: 'none' | 'freckles' | 'stubble' | 'beard' | 'moustache' | string;
  lipColor?: string;
  eyeliner?: boolean;
  blushEnabled?: boolean;
  hairHighlight?: string;
  shoeStyle?:
    | 'auto'
    | 'sneakers'
    | 'high'
    | 'boots'
    | 'runner'
    | 'ankle_boots'
    | 'combat_boots'
    | 'flats'
    | 'platforms'
    | 'formal'
    | 'fantasy_boots'
    | string;
  eyesColor?: string;
  headShape?: 'round' | 'oval' | 'square' | 'heart' | 'diamond' | 'chiseled' | string;
  chinStyle?: 'soft' | 'pointed' | 'square' | 'cleft' | 'strong' | string;
  noseStyle?: 'button' | 'cute' | 'pointed' | 'sculpted' | 'broad' | 'none' | string;
  eyebrowStyle?: 'arched' | 'soft' | 'bold' | 'sharp' | 'none' | string;
  clothingStyle?: string;
  outfitColor?: string;   // Primary top fabric/armor color
  pantsStyle?: string;
  pantsColor?: string;    // Primary pants/bottoms color
  fullOutfit?: string;    // 'none' or full outfit override id
  accessory?: string;     // Primary headgear/eyewear
  extraAccessory?: string; // Necklace / earrings / hair bow / hair clip
  handAccessory?: string; // Watch / bracelet
  bagAccessory?: string;  // Handbag / satchel
  backGear?: string;
  auraEffect?: 'none' | 'ring' | 'orbs' | 'sparkles' | 'flames' | string;
  expression?: 'happy' | 'neutral' | 'determined' | 'chill' | 'confident' | 'excited' | 'focused' | string;
  defaultPose?: string;
}

export interface AvatarProps {
  config?: AvatarConfig | Partial<AvatarConfig>;
  tone?: string;
  skin?: string;
  hairStyle?: string;
  hairColor?: string;
  eyesColor?: string;
  headShape?: string;
  chinStyle?: string;
  noseStyle?: string;
  eyebrowStyle?: string;
  clothingStyle?: string;
  outfitColor?: string;
  pantsStyle?: string;
  pantsColor?: string;
  accessory?: string;
  backGear?: string;
  auraEffect?: string;
  expression?: string;
  size?: number;
  className?: string;
  animated?: boolean;
  glow?: boolean;
}

// SVG Hair path outlines for various companion styles
const HAIR_PATHS: Record<string, string> = {
  short: 'M15.4 19.5 C15.2 12.4 19.4 9.6 24 9.6 C29.2 9.6 32.8 12.6 32.6 18.6 C30.2 15.6 26.4 14.6 22.2 15.2 C19 15.6 16.9 17.2 15.4 19.5 Z',
  long: 'M14.2 31 C13.2 15 17.6 9.2 24 9.2 C30.4 9.2 34.8 15 33.8 31 C31.8 25.5 31.8 18.4 29.8 16.4 C26 17.2 21 16.8 18.2 16.4 C16.2 18.4 16.2 25.5 14.2 31 Z',
  bun: 'M15.4 19.5 C15.2 12.4 19.4 9.6 24 9.6 C29.2 9.6 32.8 12.6 32.6 18.6 C30.2 15.6 26.4 14.6 22.2 15.2 C19 15.6 16.9 17.2 15.4 19.5 Z M24 2.5 C26.6 2.5 28.4 4.3 28.4 6.6 C28.4 8.9 26.6 10.4 24 10.4 C21.4 10.4 19.6 8.9 19.6 6.6 C19.6 4.3 21.4 2.5 24 2.5 Z',
  twinbuns: 'M15.4 19.5 C15.2 12.4 19.4 9.6 24 9.6 C29.2 9.6 32.8 12.6 32.6 18.6 C30.2 15.6 26.4 14.6 22.2 15.2 C19 15.6 16.9 17.2 15.4 19.5 Z M14 6.5 A3.3 3.3 0 1 1 14 13.1 A3.3 3.3 0 1 1 14 6.5 Z M34 6.5 A3.3 3.3 0 1 1 34 13.1 A3.3 3.3 0 1 1 34 6.5 Z',
  curly: 'M15 20.5 C13 15 16 9 21 9.6 C23 7.4 28 7.8 30 10.6 C34 11.6 34.6 16.6 33 20.5 C31.4 16.6 28 15.2 24 15.2 C20 15.2 16.6 16.6 15 20.5 Z',
  spiky: 'M15.4 19.5 L16.2 10.8 L20.2 14.5 L24 6.8 L27.8 14.5 L31.8 10.8 L32.6 19.5 C30.2 16.2 26.4 15.4 22.2 15.8 C19 16.2 17 17.5 15.4 19.5 Z',
  afro: 'M12 21 C11 14 15 6 24 6 C33 6 37 14 36 21 C34.5 16.5 30 14 24 14 C18 14 13.5 16.5 12 21 Z',
  ponytail: 'M15.4 19.5 C15.2 12.4 19.4 9.6 24 9.6 C29.2 9.6 32.8 12.6 32.6 18.6 C30.2 15.6 26.4 14.6 22.2 15.2 C19 15.6 16.9 17.2 15.4 19.5 Z M28 10 C33 9 37 14 36 23 C34.5 21 33 17 31 13.5 Z',
  mohawk: 'M20 17 L21.2 7.5 L24 5.5 L26.8 7.5 L28 17 C26.5 15 21.5 15 20 17 Z',
  dreads: 'M14.5 28 L14.5 17 C14.5 11.5 18.5 9.2 24 9.2 C29.5 9.2 33.5 11.5 33.5 17 L33.5 28 L31.2 28 L31.2 18 L29.5 26.5 L27.6 17.5 L25.4 16.4 L22.6 16.4 L20.4 17.5 L18.5 26.5 L16.8 18 L16.8 28 Z',
  bob: 'M14.2 26 C13.8 13.5 18 9.2 24 9.2 C30 9.2 34.2 13.5 33.8 26 C32.2 24.5 31.8 19.2 30.2 16.4 C27.2 15.4 20.6 16.2 17.4 17.4 C16.2 19.8 15.8 24.5 14.2 26 Z',
  undercut: 'M16 17.5 C15.8 10.6 20 7.4 25.5 7.4 C30.5 7.4 33 10.2 32.2 14.8 C29.4 13.2 25 13 21.2 14.4 C18.8 15.2 17.2 16.4 16 17.5 Z',
  curtains: 'M14 21 Q12 8 24 9 Q36 8 34 21 Q27 19 24 13 Q21 19 14 21',
  waves: 'M14 33 C9 27 15 23 13 18 Q13 7 24 9 Q36 7 35 18 C33 23 39 27 34 33 L31 29 L31 18 Q26 18 24 14 Q22 18 17 18 L17 29 Z',
  braids: 'M14 22 Q11 9 24 9 Q37 9 34 22 Q25 17 24 14 Q21 18 14 22 M14 22 Q10 24 13 26 Q9 28 12 30 Q8 32 12 35 Q16 34 14 30 Q17 28 15 26 Q18 24 14 22 M34 22 Q38 24 35 26 Q39 28 36 30 Q40 32 36 35 Q32 34 34 30 Q31 28 33 26 Q30 24 34 22',
  bald: '',
};

export default function Avatar({
  config,
  tone,
  skin,
  hairStyle,
  hairColor,
  eyesColor,
  headShape,
  chinStyle,
  noseStyle,
  eyebrowStyle,
  clothingStyle,
  outfitColor,
  pantsStyle,
  pantsColor,
  accessory,
  backGear,
  expression,
  size = 48,
  className = '',
  glow = false,
}: AvatarProps) {
  // Resolve configuration attributes with fallbacks
  const activeTone = config?.tone || tone || '#06b6d4';
  const activeSkin = config?.skin || skin || '#f0c4a0';
  const activeHairStyle = config?.hairStyle || hairStyle || 'short';
  const activeHairColor = config?.hairColor || hairColor || '#2b2118';
  const activeEyesColor = config?.eyesColor || eyesColor || '#1a1a2e';
  const activeHeadShape = config?.headShape || headShape || 'round';
  const activeChinStyle = config?.chinStyle || chinStyle || 'soft';
  const activeNoseStyle = config?.noseStyle || noseStyle || 'button';
  const activeEyebrowStyle = config?.eyebrowStyle || eyebrowStyle || 'arched';
  const activeOutfit = config?.outfitColor || outfitColor || activeTone;
  const activeClothing = config?.clothingStyle || clothingStyle || 'hoodie';
  const activePants = config?.pantsStyle || pantsStyle || 'joggers';
  const activePantsColor = config?.pantsColor || pantsColor || '#0f172a';
  const activeAccessory = config?.accessory || accessory || 'none';
  const activeBackGear = config?.backGear || backGear || 'none';
  const activeExpression = config?.expression || expression || 'happy';

  // Head silhouette path reflecting headShape + chinStyle
  const headRx = .58*dial(config?.sculpt,'faceWidth') + (activeHeadShape === 'long'?7.95:activeHeadShape === 'angular'?8.6:
    activeHeadShape === 'oval' ? 8.3 :
    activeHeadShape === 'square' ? 9.3 :
    activeHeadShape === 'heart' ? 9.4 :
    activeHeadShape === 'diamond' ? 8.8 :
    activeHeadShape === 'chiseled' ? 8.9 : 9);
  const headRy = activeHeadShape === 'long'?11.15:
    activeHeadShape === 'oval' ? 10.6 :
    activeHeadShape === 'square' ? 9.7 :
    activeHeadShape === 'diamond' ? 10.3 :
    activeHeadShape === 'chiseled' ? 10.1 : 10;
  const browStroke =
    activeEyebrowStyle === 'bold' ? 1.85 :
    activeEyebrowStyle === 'sharp' ? 1.05 :
    activeEyebrowStyle === 'soft' ? 1.2 : 1.3;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className={className}
      style={{
        display: 'block',
        filter: glow ? `drop-shadow(0 0 10px ${activeTone})` : 'none',
        transition: 'filter 0.3s ease',
      }}
      aria-hidden="true"
    >
      {/* Background aura circle */}
      <circle cx="24" cy="24" r="23" fill={activeTone} opacity="0.16" />
      <circle cx="24" cy="24" r="23" fill="none" stroke={activeTone} strokeWidth="1.5" opacity="0.65" />

      {/* Back gear behind character */}
      {activeBackGear === 'butterfly' && (
        <path d="M23 37 Q2 12 4 30 Q4 36 12 36 Q6 44 15 43 L23 38 M25 37 Q46 12 44 30 Q44 36 36 36 Q42 44 33 43 L25 38" fill={activeTone} />
      )}
      {activeBackGear === 'star' && <path d="M38 17 L40 22 L45 22 L41 26 L42 31 L38 28 L34 31 L35 26 L31 22 L36 22 Z" fill={activeTone} />}
      {activeBackGear === 'wings' && (
        <g fill={activeTone} opacity="0.72">
          <path d="M16 32 L5 23 L7 31 L14 36 Z" />
          <path d="M32 32 L43 23 L41 31 L34 36 Z" />
        </g>
      )}
      {activeBackGear === 'cape' && (
        <path d="M14 33 L10 44 L38 44 L34 33 Z" fill={activeTone} opacity="0.75" />
      )}
      {activeBackGear === 'blades' && (
        <g stroke={activeTone} strokeWidth="2" strokeLinecap="round" opacity="0.85">
          <line x1="12" y1="12" x2="29" y2="38" />
          <line x1="36" y1="12" x2="19" y2="38" />
        </g>
      )}
      {activeBackGear === 'jetpack' && (
        <g fill="#475569">
          <rect x="12" y="30" width="4" height="8" rx="1.5" />
          <rect x="32" y="30" width="4" height="8" rx="1.5" />
          <circle cx="14" cy="39" r="1.4" fill={activeTone} />
          <circle cx="34" cy="39" r="1.4" fill={activeTone} />
        </g>
      )}
      {activeBackGear === 'shield' && (
        <polygon points="24,18 35,24 35,36 24,42 13,36 13,24" fill="#1e293b" stroke={activeTone} strokeWidth="1.6" />
      )}
      {activeBackGear === 'haloRing' && (
        <circle cx="24" cy="24" r="14.5" fill="none" stroke={activeTone} strokeWidth="1.5" opacity="0.7" />
      )}
      {activeBackGear === 'katana' && (
        <line x1="36" y1="11" x2="18" y2="39" stroke={activeTone} strokeWidth="2.2" strokeLinecap="round" />
      )}
      {activeBackGear === 'hoverdrone' && (
        <g>
          <circle cx="39" cy="14" r="3" fill="#0f172a" stroke={activeTone} strokeWidth="1" />
          <circle cx="39" cy="14" r="1.2" fill={activeTone} />
        </g>
      )}
      {activeBackGear === 'guitar' && (
        <g transform="rotate(-48 24 31)">
          <rect x="22.8" y="10" width="2.4" height="28" rx=".6" fill="#784321" stroke="#deb88f" strokeWidth=".6" />
          <rect x="22" y="9" width="4" height="6" rx="1" fill="#edbb78" />
          <path d="M24 34 Q17 30 19 36 C11 46 37 46 29 36 Q31 30 24 34" fill={activeTone} />
          <path d="M23 36 H25 V40 H23 Z" fill="white" />
        </g>
      )}
      {activeBackGear === 'thrusters' && (
        <g fill={activeTone} opacity="0.78">
          <path d="M13 30 L8 22 L12 37 Z" />
          <path d="M35 30 L40 22 L36 37 Z" />
        </g>
      )}

      {/* Subtle pants band hint at bottom of 2D pin */}
      <rect x="17" y="42.2" width="6" height="4.2" rx="1.8" fill={activePants === 'shorts' ? activeSkin : activePantsColor} opacity="0.95" />
      <rect x="25" y="42.2" width="6" height="4.2" rx="1.8" fill={activePants === 'shorts' ? activeSkin : activePantsColor} opacity="0.95" />
      {(['pleated','tiered','denim_skirt','long_skirt','evening','indian','sundress'].includes(activePants)) && (
        <path d="M16 41.2 L32 41.2 L33.4 45.2 L14.6 45.2 Z" fill={activePantsColor} opacity="0.95" />
      )}

      {activePants === 'tiered' && <path d="M15.4 43.4 Q24 45 32.6 43.4" fill="none" stroke={activeTone} strokeWidth="1" />}

      {/* Body / outfit */}
      <ellipse cx="24" cy="38" rx={config?.bodyStyle === 'male' ? 11.9 : config?.bodyStyle === 'female' ? 9.5 : 10.5} ry="5.8" fill={activeOutfit} opacity="0.95" />
      {(activeClothing === 'tank' || activeClothing === 'halter') && (
        <>
          <path d="M17.7 33.4 Q13 35 13.8 39 L16.3 40 Z M30.3 33.4 Q35 35 34.2 39 L31.7 40 Z" fill={activeSkin} />
          <path d={activeClothing === 'tank' ? 'M20 33 Q24 41 28 33' : 'M17 38 L21 33 H27 L31 38'}
            fill={activeClothing === 'tank' ? activeSkin : 'none'} stroke={activeTone} strokeWidth="1.3" />
        </>
      )}
      {activeClothing === 'wrap' && <path d="M18 34 L29 41 H17 M30 34 L24 38" stroke={activeTone} strokeWidth="1.6" fill="none" />}
      {activeClothing === 'blouse' && (
        <>
          <path d="M18 34 Q20 39 24 36 Q28 39 30 34" fill="white" />
          <path d="M20 35 L28 39 V35 L20 39 Z" fill={activeTone} />
        </>
      )}
      {activeClothing === 'denim' && <path d="M17 38 H21 M24 35 V43 M27 38 H31" stroke={activeTone} strokeWidth="2" />}
      {(activeClothing === 'sailor' || activeClothing === 'windbreaker') && (
        <path d="M16 35 L24 40 L32 35" fill="none" stroke={activeTone} strokeWidth="2.5" />
      )}
      {activeClothing === 'armor' && (
        <path d="M19 35 L24 39 L29 35 L27 42 L21 42 Z" fill={activeTone} opacity="0.9" />
      )}
      {activeClothing === 'robe' && (
        <path d="M17 34 L24 41 L31 34" fill="none" stroke={activeTone} strokeWidth="1.8" />
      )}
      {(activeClothing === 'jacket' || activeClothing === 'bomber' || activeClothing === 'trench') && (
        <line x1="24" y1="33" x2="24" y2="43" stroke={activeTone} strokeWidth="2" />
      )}
      {activeClothing === 'jersey' && (
        <path d="M16 39 L32 34" stroke={activeTone} strokeWidth="2.4" />
      )}
      {['tux','blazer'].includes(activeClothing) && (
        <>
          <path d="M21 33 L24 39 L27 33 Z" fill="#f8fafc" />
          <circle cx="24" cy="35" r="1.2" fill={activeTone} />
        </>
      )}
      {activeClothing === 'hoodie' && (
        <>
          <line x1="22" y1="34" x2="22" y2="39" stroke={activeTone} strokeWidth="1.1" strokeLinecap="round" />
          <line x1="26" y1="34" x2="26" y2="39" stroke={activeTone} strokeWidth="1.1" strokeLinecap="round" />
        </>
      )}
      {activeClothing === 'vest' && (
        <>
          <rect x="19" y="34.5" width="3.5" height="5.5" rx="0.8" fill={activeTone} opacity="0.65" />
          <rect x="25.5" y="34.5" width="3.5" height="5.5" rx="0.8" fill={activeTone} opacity="0.65" />
        </>
      )}
      {['kimono','saree'].includes(activeClothing) && (
        <>
          <path d="M19 33 L27 41" stroke={activeTone} strokeWidth="1.7" />
          <rect x="15.5" y="39.5" width="17" height="2" rx="0.8" fill={activeTone} opacity="0.85" />
        </>
      )}
      {activeClothing === 'sweater' && (
        <path d="M16.5 36.5 Q24 39 31.5 36.5" fill="none" stroke={activeTone} strokeWidth="1.2" opacity="0.7" />
      )}
      {activeClothing === 'tshirt' && (
        <circle cx="24" cy="37.8" r="1.8" fill={activeTone} opacity="0.85" />
      )}

      {/* Neck */}
      <rect x="21" y="30" width="6" height="5" rx="2" fill={activeSkin} />

      {/* Halo behind top of head */}
      {activeAccessory === 'halo' && (
        <ellipse cx="24" cy="6.2" rx="8.5" ry="2.1" fill="none" stroke="#fbbf24" strokeWidth="1.8" />
      )}

      {/* Head */}
      {activeChinStyle === 'pointed' || activeHeadShape === 'soft' || activeHeadShape === 'heart' || activeHeadShape === 'diamond' ? (
        <path
          d={`M ${24 - headRx} 21 C ${24 - headRx} 11.5, ${24 + headRx} 11.5, ${24 + headRx} 21 C ${24 + headRx} 28, 28 31.8, 24 32.8 C 20 31.8, ${24 - headRx} 28, ${24 - headRx} 21 Z`}
          fill={activeSkin}
        />
      ) : activeChinStyle === 'square' || activeHeadShape === 'square' ? (
        <rect
          x={24 - headRx}
          y={22 - headRy}
          width={headRx * 2}
          height={headRy * 2}
          rx={activeHeadShape === 'square' ? 6.5 : 8}
          fill={activeSkin}
        />
      ) : (
        <ellipse cx="24" cy="22" rx={headRx} ry={headRy} fill={activeSkin} />
      )}
      {activeChinStyle === 'cleft' && (
        <line x1="24" y1="30.2" x2="24" y2="31.5" stroke="#000" strokeOpacity="0.16" strokeWidth="0.9" strokeLinecap="round" />
      )}

      {config?.faceDetail === 'freckles' && [18, 28].map(x => (
        <g key={x} fill="#713920" opacity="0.7">
          <circle cx={x} cy="24" r=".31" /><circle cx={x + 1} cy="24.8" r=".28" />
          <circle cx={x + 1.9} cy="24" r=".34" />
        </g>
      ))}
      {(config?.faceDetail === 'beard' || config?.faceDetail === 'stubble') && (
        <path d="M15.4 23 Q24 35.4 32.6 23 Q31 32.4 24 32.4 Q17 32.4 15.4 23" fill={activeHairColor}
          opacity={config.faceDetail === 'beard' ? 0.9 : 0.33} />
      )}
      {(config?.faceDetail === 'beard' || config?.faceDetail === 'moustache') && (
        <path d="M21 27 Q24 24.6 27 27" stroke={activeHairColor} strokeWidth="1.04" strokeLinecap="round" fill="none" />
      )}
      {/* Subtle cheek blush */}
      <ellipse cx="18.2" cy="25.2" rx="1.6" ry="0.9" fill="#fb7185" opacity="0.28" />
      <ellipse cx="29.8" cy="25.2" rx="1.6" ry="0.9" fill="#fb7185" opacity="0.28" />

      {/* Ears */}
      <ellipse cx="15.2" cy="23" rx="1.5" ry="2" fill={activeSkin} />
      <ellipse cx="32.8" cy="23" rx="1.5" ry="2" fill={activeSkin} />

      {/* Hair (if not bald) */}
      {activeHairStyle !== 'bald' && HAIR_PATHS[activeHairStyle] && (
        <path d={HAIR_PATHS[activeHairStyle]} fill={activeHairColor} />
      )}

      {/* Headband accessory */}
      {config?.hairHighlight && config.hairHighlight !== 'none' && activeHairStyle !== 'bald' && (
        <path d="M26 11 Q31 12 32 17 Q28 16 26 11" fill={config.hairHighlight} />
      )}
      {activeAccessory === 'starclips' && <path d="M31 12 L32 15 L35 15 L33 17 L34 20 L31 18 L28 20 L29 17 L27 15 L30 15 Z" fill={activeTone} />}
      {activeAccessory === 'earrings' && [14, 34].map(x => <circle key={x} cx={x} cy="26" r="1.6" stroke={activeTone} fill="none" />)}
      {activeAccessory === 'headband' && (
        <rect x="14.8" y="15" width="18.4" height="3" rx="1.5" fill={activeTone} />
      )}

      {/* Eyebrows reflecting expression & style */}
      {activeEyebrowStyle !== 'none' && (
        activeExpression === 'determined' || activeExpression === 'focused' ? (
          <g stroke={activeHairColor} strokeWidth={browStroke} strokeLinecap="round" opacity="0.88">
            <path d="M18.2 18.2 Q20.4 18.3 22 19.6" fill="none" />
            <path d="M29.8 18.2 Q27.6 18.3 26 19.6" fill="none" />
          </g>
        ) : activeExpression === 'confident' ? (
          <g stroke={activeHairColor} strokeWidth={browStroke} strokeLinecap="round" opacity="0.85">
            <path d="M18.4 19.2 Q20.2 18.2 22 18.9" fill="none" />
            <path d="M26 19.1 Q27.9 17.1 29.8 18.5" fill="none" />
          </g>
        ) : ['excited','laughing','surprised'].includes(activeExpression) ? (
          <g stroke={activeHairColor} strokeWidth={browStroke} strokeLinecap="round" opacity="0.85">
            <path d="M18.3 18.8 Q20.3 16.8 22.2 18.6" fill="none" />
            <path d="M25.8 18.6 Q27.7 16.8 29.7 18.8" fill="none" />
          </g>
        ) : (
          <g stroke={activeHairColor} strokeWidth={browStroke} strokeLinecap="round" opacity="0.78">
            <path d="M18.5 19.0 Q20.4 17.5 22.2 18.8" fill="none" />
            <path d="M25.8 18.8 Q27.6 17.5 29.5 19.0" fill="none" />
          </g>
        )
      )}

      {/* Eyes & Pupil Highlights */}
      {activeAccessory === 'sunglasses' ? (
        <g fill="#18181b">
          <rect x="17.6" y="20.2" width="5.4" height="3.8" rx="1.2" />
          <rect x="25" y="20.2" width="5.4" height="3.8" rx="1.2" />
          <line x1="23" y1="22" x2="25" y2="22" stroke="#18181b" strokeWidth="1.2" />
        </g>
      ) : activeAccessory === 'visor' ? (
        <g>
          <path d="M15.8 20.2 Q24 19 32.2 20.2 L31.2 24 Q24 25.2 16.8 24 Z" fill={activeTone} opacity="0.82" />
          <line x1="17.8" y1="21.8" x2="22.5" y2="21.6" stroke="#ffffff" strokeWidth="1" opacity="0.7" strokeLinecap="round" />
        </g>
      ) : (
        <>
          <ellipse cx="20.5" cy="22" rx="1.5" ry={activeExpression === 'chill' || config?.eyeStyle === 'almond' ? 1.2 : 1.8} fill={activeEyesColor} />
          <ellipse cx="27.5" cy="22" rx="1.5" ry={activeExpression === 'chill' || config?.eyeStyle === 'almond' ? 1.2 : 1.8} fill={activeEyesColor} />
          {config?.eyeStyle === 'lash' && <path d="M17.9 20.3 Q19.8 21.3 20.4 20.6 M30.1 20.3 Q28.2 21.3 27.6 20.6" stroke="#2c1821" strokeWidth=".8" fill="none" />}
          <circle cx="21.1" cy="21.3" r="0.55" fill="white" />
          <circle cx="28.1" cy="21.3" r="0.55" fill="white" />
        </>
      )}

      {/* Clear Spectacles / Glasses */}
      {activeAccessory === 'glasses' && (
        <g fill="none" stroke="#27272a" strokeWidth="1.1">
          <circle cx="20.5" cy="22" r="2.9" />
          <circle cx="27.5" cy="22" r="2.9" />
          <line x1="23.4" y1="22" x2="24.6" y2="22" />
        </g>
      )}

      {/* Headphones */}
      {activeAccessory === 'headphones' && (
        <g>
          <path d="M14 22 C14 10 34 10 34 22" fill="none" stroke="#1e293b" strokeWidth="2.4" />
          <rect x="12.2" y="19.5" width="3.6" height="6.8" rx="1.6" fill="#0f172a" stroke={activeTone} strokeWidth="0.9" />
          <rect x="32.2" y="19.5" width="3.6" height="6.8" rx="1.6" fill="#0f172a" stroke={activeTone} strokeWidth="0.9" />
        </g>
      )}

      {/* Cap accessory */}
      {activeAccessory === 'cap' && (
        <g>
          <path d="M14.8 17 Q24 9.5 33.2 17 Z" fill={activeTone} />
          <path d="M17 17 Q24 14.8 35.5 18" stroke={activeTone} strokeWidth="2.6" strokeLinecap="round" />
        </g>
      )}

      {/* Beanie accessory */}
      {activeAccessory === 'beanie' && (
        <g>
          <path d="M15 17.5 C15 9.8 33 9.8 33 17.5 Z" fill={activeTone} />
          <rect x="14.4" y="15.5" width="19.2" height="3.2" rx="1.5" fill={activeOutfit} />
          <circle cx="24" cy="9.4" r="2.2" fill={activeTone} />
        </g>
      )}

      {/* Crown accessory */}
      {activeAccessory === 'crown' && (
        <g>
          <path d="M17 13 L18 7.5 L21.5 11 L24 6 L26.5 11 L30 7.5 L31 13 Z" fill="#fbbf24" stroke="#d97706" strokeWidth="0.7" />
          <circle cx="24" cy="11.2" r="1" fill={activeTone} />
        </g>
      )}

      {/* Horns accessory */}
      {activeAccessory === 'horns' && (
        <g>
          <path d="M17 13.5 L14 6.5 L19.8 12 Z" fill={activeTone} />
          <path d="M31 13.5 L34 6.5 L28.2 12 Z" fill={activeTone} />
        </g>
      )}

      {/* Cat Ears accessory */}
      {activeAccessory === 'catears' && (
        <g>
          <path d="M14.8 14 L15.5 6.8 L21.2 12 Z" fill="#1e293b" />
          <path d="M16.2 12.6 L16.5 8.8 L19.8 11.7 Z" fill={activeTone} />
          <path d="M33.2 14 L32.5 6.8 L26.8 12 Z" fill="#1e293b" />
          <path d="M31.8 12.6 L31.5 8.8 L28.2 11.7 Z" fill={activeTone} />
        </g>
      )}

      {/* Cyber Mask */}
      {activeAccessory === 'cybermask' && (
        <g>
          <path d="M16.2 24.5 L31.8 24.5 L29.6 31.4 Q24 33 18.4 31.4 Z" fill="#0f172a" stroke={activeTone} strokeWidth="0.9" />
          <circle cx="20.2" cy="28" r="1.4" fill="none" stroke={activeTone} strokeWidth="0.9" />
          <circle cx="27.8" cy="28" r="1.4" fill="none" stroke={activeTone} strokeWidth="0.9" />
        </g>
      )}

      {/* Antennas */}
      {activeAccessory === 'antennas' && (
        <g stroke="#1e293b" strokeWidth="1.2" strokeLinecap="round">
          <path d="M15 20 Q13 12 15.5 7.5" fill="none" />
          <path d="M33 20 Q35 12 32.5 7.5" fill="none" />
          <circle cx="15.5" cy="7.2" r="1.6" fill={activeTone} stroke="none" />
          <circle cx="32.5" cy="7.2" r="1.6" fill={activeTone} stroke="none" />
        </g>
      )}

      {/* Monocle */}
      {activeAccessory === 'monocle' && (
        <g>
          <circle cx="27.5" cy="22" r="3" fill={activeTone} fillOpacity="0.22" stroke="#fbbf24" strokeWidth="1.1" />
          <path d="M30.5 22.8 Q32.5 26.5 31.8 28.5" fill="none" stroke="#fbbf24" strokeWidth="0.7" />
        </g>
      )}

      {/* Goggles */}
      {activeAccessory === 'goggles' && (
        <g>
          <rect x="14.6" y="14.5" width="18.8" height="2.4" rx="1" fill="#3b231c" />
          <circle cx="20.4" cy="15.8" r="2.6" fill={activeTone} stroke="#d97706" strokeWidth="1" />
          <circle cx="27.6" cy="15.8" r="2.6" fill={activeTone} stroke="#d97706" strokeWidth="1" />
        </g>
      )}

      {/* Tiara */}
      {activeAccessory === 'tiara' && (
        <g>
          <path d="M17 13.5 Q24 8.5 31 13.5" fill="none" stroke="#e2e8f0" strokeWidth="1.2" />
          <polygon points="24,8 25.5,11 24,13 22.5,11" fill={activeTone} />
        </g>
      )}

      {/* Samurai Crest */}
      {activeAccessory === 'samurai' && (
        <g>
          <rect x="14.8" y="14.8" width="18.4" height="2.4" rx="1" fill="#0f172a" />
          <path d="M24 15.2 L17.5 7.2" stroke="#fbbf24" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M24 15.2 L30.5 7.2" stroke="#fbbf24" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="24" cy="15" r="1.4" fill={activeTone} />
        </g>
      )}

      {/* Nose */}
      {activeNoseStyle !== 'none' && (
        activeNoseStyle === 'pointed' ? (
          <path d="M24 23.4 L25 25.3 L23 25.3 Z" fill={activeHairColor} opacity="0.28" />
        ) : activeNoseStyle === 'sculpted' ? (
          <g fill="none" stroke={activeHairColor} strokeOpacity="0.34" strokeLinecap="round">
            <line x1="24" y1="23.2" x2="24" y2="25.2" strokeWidth="0.9" />
            <ellipse cx="24" cy="25.2" rx="1.2" ry="0.65" fill={activeHairColor} fillOpacity="0.24" stroke="none" />
          </g>
        ) : activeNoseStyle === 'broad' ? (
          <ellipse cx="24" cy="24.9" rx="1.45" ry="0.78" fill={activeHairColor} opacity="0.28" />
        ) : activeNoseStyle === 'cute' ? (
          <ellipse cx="24" cy="24.6" rx="0.75" ry="0.48" fill="#fb7185" opacity="0.38" />
        ) : (
          <ellipse cx="24" cy="24.8" rx="0.95" ry="0.62" fill={activeHairColor} opacity="0.28" />
        )
      )}

      {/* Mouth Expression */}
      {activeExpression === 'sad' ? <path d="M21 29 Q24 26 27 29" stroke={activeHairColor} strokeWidth="1.2" fill="none"/> : activeExpression === 'determined' ? (
        <path d="M21 28 Q24 27 27 28" fill="none" stroke={activeHairColor} strokeWidth="1.4" strokeLinecap="round" opacity="0.78" />
      ) : ['focused','thinking','neutral'].includes(activeExpression) ? (
        <line x1="21.5" y1="28" x2="26.5" y2="28" stroke={activeHairColor} strokeWidth="1.3" strokeLinecap="round" opacity="0.78" />
      ) : activeExpression === 'chill' ? (
        <path d="M21.5 27.6 Q24 28.8 26.5 27.6" fill="none" stroke={activeHairColor} strokeWidth="1.2" strokeLinecap="round" opacity="0.68" />
      ) : activeExpression === 'confident' ? (
        <path d="M21 28.2 Q25 28.8 27.6 26.4" fill="none" stroke={activeHairColor} strokeWidth="1.3" strokeLinecap="round" opacity="0.78" />
      ) : ['excited','laughing','surprised'].includes(activeExpression) ? (
        <path d="M20.5 26.8 Q24 31.6 27.5 26.8 Z" fill="#e11d48" stroke={activeHairColor} strokeWidth="0.9" opacity="0.88" />
      ) : (
        <path d="M21 27.3 Q24 30.2 27 27.3" fill="none" stroke={activeHairColor} strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
      )}
    </svg>
  );
}

// 6 Pre-made avatar companion presets
export const AVATAR_CONFIGS: AvatarConfig[] = [
  { name: 'Alex', tone: '#06b6d4', skin: '#f0c4a0', hairStyle: 'short', hairColor: '#2b2118', clothingStyle: 'hoodie', outfitColor: '#1e293b', pantsStyle: 'joggers', pantsColor: '#0f172a', auraEffect: 'ring' },
  { name: 'Sam', tone: '#14b8a6', skin: '#c98e66', hairStyle: 'long', hairColor: '#1b1410', clothingStyle: 'jacket', outfitColor: '#0f172a', pantsStyle: 'jeans', pantsColor: '#1e3a5f', backGear: 'cape' },
  { name: 'Jordan', tone: '#38bdf8', skin: '#8d5a3b', hairStyle: 'bun', hairColor: '#120d0a', clothingStyle: 'robe', outfitColor: '#1e293b', pantsStyle: 'leggings', pantsColor: '#0f172a', accessory: 'halo', auraEffect: 'orbs' },
  { name: 'Taylor', tone: '#f43f5e', skin: '#f3d3b8', hairStyle: 'twinbuns', hairColor: '#6b3f1f', clothingStyle: 'jersey', outfitColor: '#312e81', pantsStyle: 'shorts', pantsColor: '#1e1b4b', accessory: 'headphones' },
  { name: 'Morgan', tone: '#8b5cf6', skin: '#e0a982', hairStyle: 'spiky', hairColor: '#3a2a1e', clothingStyle: 'armor', outfitColor: '#0f172a', pantsStyle: 'greaves', pantsColor: '#1e293b', accessory: 'visor', backGear: 'wings' },
  { name: 'Casey', tone: '#10b981', skin: '#f0c4a0', hairStyle: 'afro', hairColor: '#a35f2a', clothingStyle: 'bomber', outfitColor: '#1f2937', pantsStyle: 'cargo', pantsColor: '#365314', accessory: 'glasses', backGear: 'backpack' },
];
