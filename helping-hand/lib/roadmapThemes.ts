export type SportTheme = 'football' | 'track';
export type RoadmapThemeId =
  | SportTheme
  | 'ocean'
  | 'sunset'
  | 'aurora'
  | 'sakura'
  | 'volcanic'
  | 'daylight'
  | 'cyberpunk'
  | 'floating';

export type RoadmapRoadStyle = 'neon' | 'obsidian' | 'crystal' | 'gold' | 'stone' | 'wood';
export type RoadmapEnvEffect = 'aurora' | 'fireflies' | 'stars' | 'none';
export type RoadmapAccentMode = 'avatar' | 'theme' | 'custom';
export type RoadmapAmbientSpeed = 'calm' | 'normal' | 'hyper';

export interface RoadmapConfig {
  theme: RoadmapThemeId;
  accentMode: RoadmapAccentMode;
  accentColor: string;
  roadStyle: RoadmapRoadStyle;
  envEffect: RoadmapEnvEffect;
  showChevrons: boolean;
  showPylons: boolean;
  showGrid: boolean;
  ambientSpeed: RoadmapAmbientSpeed;
}

export const DEFAULT_ROADMAP_CONFIG: RoadmapConfig = {
  theme: 'ocean',
  accentMode: 'avatar',
  accentColor: '#06b6d4',
  roadStyle: 'neon',
  envEffect: 'aurora',
  showChevrons: true,
  showPylons: true,
  showGrid: true,
  ambientSpeed: 'normal',
};

export type BiomeParticleType = 'mist' | 'dust' | 'snow' | 'petals' | 'embers' | 'pollen' | 'rain' | 'sparkle';
export type CelestialType = 'moon' | 'sun' | 'ringed' | 'none';
export type LampStyle = 'modern' | 'lantern' | 'toro' | 'brazier' | 'crystal';

export interface RoadmapThemePalette {
  id: RoadmapThemeId;
  label: string;
  subtitle: string;
  swatch: string; // CSS gradient preview
  isLight: boolean;
  accent: string;
  bgHex: number;
  fogColor: number;
  fogDensity: number;
  floorColor: number;
  terrainAccent: number;
  mountainColor: number;
  waterColor: number;
  waterOpacity: number;
  gridPrimary: number;
  gridSecondary: number;
  auroraPrimary: number;
  auroraSecondary: number;
  starColor: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  bottomGlowColor: number;
  skyZenith: string;
  skyHorizon: string;
  skyGround: string;
  celestial: CelestialType;
  celestialColor: string;
  celestialGlow: string;
  particleType: BiomeParticleType;
  particleColor: number;
  lampStyle: LampStyle;
  defaultRoadStyle: RoadmapRoadStyle;
  hasWater: boolean;
  // 2D SVG gradient colors
  skyTop: string;
  skyMid: string;
  skyBot: string;
  hillFar: string;
  hillMid: string;
  ground: string;
  roadBorder: string;
  roadSurface: string;
  labelMuted: string;
}

export function isSportTheme(id: RoadmapThemeId): id is SportTheme {
  return id === 'football' || id === 'track';
}

const landscapes: Record<Exclude<RoadmapThemeId, SportTheme>, RoadmapThemePalette> = {
  ocean: {
    id: 'ocean',
    label: 'Ocean Night',
    subtitle: 'Moonlit causeway & lighthouse',
    swatch: 'linear-gradient(135deg, #041016, #0891b2, #14b8a6)',
    isLight: false,
    accent: '#06b6d4',
    bgHex: 0x061926,
    fogColor: 0x0b2638,
    fogDensity: 0.0085,
    floorColor: 0x0e2a38,
    terrainAccent: 0x1a3f4d,
    mountainColor: 0x0d2635,
    waterColor: 0x0a3954,
    waterOpacity: 0.88,
    gridPrimary: 0x0e7490,
    gridSecondary: 0x082f42,
    auroraPrimary: 0x06b6d4,
    auroraSecondary: 0x2dd4bf,
    starColor: 0xe0f2fe,
    sunColor: 0xdff6ff,
    sunIntensity: 2.1,
    hemiSky: 0x3b82a8,
    hemiGround: 0x0c2430,
    hemiIntensity: 1.05,
    bottomGlowColor: 0x14b8a6,
    skyZenith: '#020b14',
    skyHorizon: '#0e334a',
    skyGround: '#04121d',
    celestial: 'moon',
    celestialColor: '#eef8ff',
    celestialGlow: '#38bdf8',
    particleType: 'mist',
    particleColor: 0x7dd3fc,
    lampStyle: 'modern',
    defaultRoadStyle: 'neon',
    hasWater: true,
    skyTop: '#02090d',
    skyMid: '#041016',
    skyBot: '#092430',
    hillFar: '#071a23',
    hillMid: '#09212c',
    ground: '#061720',
    roadBorder: '#030b10',
    roadSurface: '#0e2c3a',
    labelMuted: '#6b93a5',
  },
  daylight: {
    id: 'daylight',
    label: 'Alpine Meadow',
    subtitle: 'Sunlit valley, river & pines',
    swatch: 'linear-gradient(135deg, #38bdf8, #86efac, #15803d)',
    isLight: true,
    accent: '#0284c7',
    bgHex: 0xaedcf7,
    fogColor: 0xcbe8f8,
    fogDensity: 0.0052,
    floorColor: 0x5c9c4e,
    terrainAccent: 0x457d3e,
    mountainColor: 0x6f8fa4,
    waterColor: 0x1ca3c4,
    waterOpacity: 0.84,
    gridPrimary: 0x0284c7,
    gridSecondary: 0x7dd3fc,
    auroraPrimary: 0x38bdf8,
    auroraSecondary: 0x2dd4bf,
    starColor: 0xffffff,
    sunColor: 0xfff8e7,
    sunIntensity: 2.8,
    hemiSky: 0xdff2ff,
    hemiGround: 0x4d7340,
    hemiIntensity: 1.55,
    bottomGlowColor: 0x7dd3fc,
    skyZenith: '#2b86d4',
    skyHorizon: '#cbeafe',
    skyGround: '#a8d5a2',
    celestial: 'sun',
    celestialColor: '#fffbe6',
    celestialGlow: '#fde68a',
    particleType: 'pollen',
    particleColor: 0xfef9c3,
    lampStyle: 'lantern',
    defaultRoadStyle: 'stone',
    hasWater: true,
    skyTop: '#38bdf8',
    skyMid: '#bae6fd',
    skyBot: '#e0f2fe',
    hillFar: '#6ea2b8',
    hillMid: '#68a65c',
    ground: '#4f8a45',
    roadBorder: '#64748b',
    roadSurface: '#475569',
    labelMuted: '#1e3a5f',
  },
  sunset: {
    id: 'sunset',
    label: 'Red Rock Canyon',
    subtitle: 'Golden mesas & desert pass',
    swatch: 'linear-gradient(135deg, #2d142c, #c2410c, #f59e0b)',
    isLight: false,
    accent: '#f59e0b',
    bgHex: 0x3d1e2b,
    fogColor: 0x7a3b3b,
    fogDensity: 0.0068,
    floorColor: 0x9c4c2e,
    terrainAccent: 0xc26c3d,
    mountainColor: 0x7d3222,
    waterColor: 0x355c6e,
    waterOpacity: 0.86,
    gridPrimary: 0xd97706,
    gridSecondary: 0x7c2d12,
    auroraPrimary: 0xf43f5e,
    auroraSecondary: 0xfbbf24,
    starColor: 0xffedd5,
    sunColor: 0xffc478,
    sunIntensity: 2.75,
    hemiSky: 0xffaa7a,
    hemiGround: 0x4d1d17,
    hemiIntensity: 1.25,
    bottomGlowColor: 0xf43f5e,
    skyZenith: '#211338',
    skyHorizon: '#e87842',
    skyGround: '#59241b',
    celestial: 'sun',
    celestialColor: '#fff1c1',
    celestialGlow: '#fb923c',
    particleType: 'dust',
    particleColor: 0xfcd34d,
    lampStyle: 'lantern',
    defaultRoadStyle: 'wood',
    hasWater: true,
    skyTop: '#1f102c',
    skyMid: '#6e283b',
    skyBot: '#d97738',
    hillFar: '#6b2c25',
    hillMid: '#8a3e28',
    ground: '#612a1d',
    roadBorder: '#1f0c09',
    roadSurface: '#45312c',
    labelMuted: '#fdba74',
  },
  aurora: {
    id: 'aurora',
    label: 'Arctic Glacier',
    subtitle: 'Frozen lake, snow peaks & aurora',
    swatch: 'linear-gradient(135deg, #041d1c, #10b981, #38bdf8)',
    isLight: false,
    accent: '#10b981',
    bgHex: 0x071a24,
    fogColor: 0x0e2f3c,
    fogDensity: 0.0072,
    floorColor: 0xc2dce8,
    terrainAccent: 0x7fa3b8,
    mountainColor: 0x2a4557,
    waterColor: 0x3b7a96,
    waterOpacity: 0.88,
    gridPrimary: 0x10b981,
    gridSecondary: 0x1e4a59,
    auroraPrimary: 0x10b981,
    auroraSecondary: 0x38bdf8,
    starColor: 0xd1fae5,
    sunColor: 0xe6f9ff,
    sunIntensity: 2.0,
    hemiSky: 0x6dd5b8,
    hemiGround: 0x163140,
    hemiIntensity: 1.2,
    bottomGlowColor: 0x10b981,
    skyZenith: '#020b14',
    skyHorizon: '#0e3b45',
    skyGround: '#0a1f29',
    celestial: 'moon',
    celestialColor: '#ecfdf5',
    celestialGlow: '#34d399',
    particleType: 'snow',
    particleColor: 0xf1f5f9,
    lampStyle: 'lantern',
    defaultRoadStyle: 'stone',
    hasWater: true,
    skyTop: '#020b12',
    skyMid: '#07222b',
    skyBot: '#104242',
    hillFar: '#163847',
    hillMid: '#245263',
    ground: '#122f3c',
    roadBorder: '#081821',
    roadSurface: '#223f4e',
    labelMuted: '#6ee7b7',
  },
  sakura: {
    id: 'sakura',
    label: 'Sakura Shrine',
    subtitle: 'Torii gates, pagoda & blossoms',
    swatch: 'linear-gradient(135deg, #27173a, #ec4899, #fda4af)',
    isLight: false,
    accent: '#ec4899',
    bgHex: 0x231730,
    fogColor: 0x452b4f,
    fogDensity: 0.0068,
    floorColor: 0x38573c,
    terrainAccent: 0x567a4d,
    mountainColor: 0x3c2d4f,
    waterColor: 0x2b4d63,
    waterOpacity: 0.85,
    gridPrimary: 0xec4899,
    gridSecondary: 0x4c2859,
    auroraPrimary: 0xf472b6,
    auroraSecondary: 0xc084fc,
    starColor: 0xfce7f3,
    sunColor: 0xffdfea,
    sunIntensity: 2.2,
    hemiSky: 0xfab8d9,
    hemiGround: 0x2b362b,
    hemiIntensity: 1.25,
    bottomGlowColor: 0xf472b6,
    skyZenith: '#1a1030',
    skyHorizon: '#8a4c78',
    skyGround: '#241b2e',
    celestial: 'moon',
    celestialColor: '#fff1f5',
    celestialGlow: '#f9a8d4',
    particleType: 'petals',
    particleColor: 0xf9a8d4,
    lampStyle: 'toro',
    defaultRoadStyle: 'stone',
    hasWater: true,
    skyTop: '#160b29',
    skyMid: '#371e4c',
    skyBot: '#753966',
    hillFar: '#39254f',
    hillMid: '#344f38',
    ground: '#243a28',
    roadBorder: '#160c26',
    roadSurface: '#3b3248',
    labelMuted: '#f9a8d4',
  },
  volcanic: {
    id: 'volcanic',
    label: 'Volcanic Caldera',
    subtitle: 'Basalt spires & molten lava',
    swatch: 'linear-gradient(135deg, #140808, #dc2626, #f97316)',
    isLight: false,
    accent: '#f97316',
    bgHex: 0x1c0b09,
    fogColor: 0x3b150e,
    fogDensity: 0.0082,
    floorColor: 0x241715,
    terrainAccent: 0x3b2420,
    mountainColor: 0x1a100f,
    waterColor: 0xff4d00,
    waterOpacity: 0.98,
    gridPrimary: 0xea580c,
    gridSecondary: 0x45160e,
    auroraPrimary: 0xef4444,
    auroraSecondary: 0xf97316,
    starColor: 0xfed7aa,
    sunColor: 0xffbc8a,
    sunIntensity: 1.9,
    hemiSky: 0x7c2d12,
    hemiGround: 0xff4500,
    hemiIntensity: 1.1,
    bottomGlowColor: 0xff4500,
    skyZenith: '#0c0505',
    skyHorizon: '#591a0d',
    skyGround: '#240a05',
    celestial: 'none',
    celestialColor: '#fb923c',
    celestialGlow: '#ef4444',
    particleType: 'embers',
    particleColor: 0xfb923c,
    lampStyle: 'brazier',
    defaultRoadStyle: 'obsidian',
    hasWater: true,
    skyTop: '#0d0404',
    skyMid: '#240c09',
    skyBot: '#5c1d10',
    hillFar: '#290f0c',
    hillMid: '#1f0b0a',
    ground: '#150707',
    roadBorder: '#0a0303',
    roadSurface: '#2d1a18',
    labelMuted: '#fdba74',
  },
  cyberpunk: {
    id: 'cyberpunk',
    label: 'Neon Skyline',
    subtitle: 'Skyscrapers & aerial traffic',
    swatch: 'linear-gradient(135deg, #09081c, #7c3aed, #06b6d4)',
    isLight: false,
    accent: '#a855f7',
    bgHex: 0x09081c,
    fogColor: 0x161233,
    fogDensity: 0.0085,
    floorColor: 0x0d0b21,
    terrainAccent: 0x1a153a,
    mountainColor: 0x120f2b,
    waterColor: 0x091326,
    waterOpacity: 0.9,
    gridPrimary: 0xa855f7,
    gridSecondary: 0x1f1947,
    auroraPrimary: 0x06b6d4,
    auroraSecondary: 0xd946ef,
    starColor: 0xe9d5ff,
    sunColor: 0xc4b5fd,
    sunIntensity: 1.75,
    hemiSky: 0x7e22ce,
    hemiGround: 0x0891b2,
    hemiIntensity: 1.15,
    bottomGlowColor: 0x06b6d4,
    skyZenith: '#050412',
    skyHorizon: '#2a124d',
    skyGround: '#070614',
    celestial: 'moon',
    celestialColor: '#f3e8ff',
    celestialGlow: '#c084fc',
    particleType: 'rain',
    particleColor: 0x67e8f9,
    lampStyle: 'modern',
    defaultRoadStyle: 'neon',
    hasWater: false,
    skyTop: '#04030e',
    skyMid: '#130b2e',
    skyBot: '#311457',
    hillFar: '#161133',
    hillMid: '#0e0b24',
    ground: '#080617',
    roadBorder: '#04020a',
    roadSurface: '#181430',
    labelMuted: '#d8b4fe',
  },
  floating: {
    id: 'floating',
    label: 'Cloud Sanctuary',
    subtitle: 'Sky islands, waterfalls & ruins',
    swatch: 'linear-gradient(135deg, #38bdf8, #fde68a, #f472b6)',
    isLight: true,
    accent: '#0ea5e9',
    bgHex: 0x99d6f2,
    fogColor: 0xd8ecf7,
    fogDensity: 0.005,
    floorColor: 0xf0f9ff,
    terrainAccent: 0x64b36b,
    mountainColor: 0x7c8ea6,
    waterColor: 0x38bdf8,
    waterOpacity: 0.78,
    gridPrimary: 0x38bdf8,
    gridSecondary: 0xbae6fd,
    auroraPrimary: 0xfbbf24,
    auroraSecondary: 0x38bdf8,
    starColor: 0xffffff,
    sunColor: 0xfff5db,
    sunIntensity: 2.55,
    hemiSky: 0xdbf0ff,
    hemiGround: 0xf5d7b8,
    hemiIntensity: 1.5,
    bottomGlowColor: 0xfbbf24,
    skyZenith: '#2570bd',
    skyHorizon: '#fde7d2',
    skyGround: '#c4e0f5',
    celestial: 'sun',
    celestialColor: '#fffbeb',
    celestialGlow: '#fcd34d',
    particleType: 'sparkle',
    particleColor: 0xfef3c7,
    lampStyle: 'crystal',
    defaultRoadStyle: 'gold',
    hasWater: false,
    skyTop: '#2a7fc4',
    skyMid: '#8ad4f5',
    skyBot: '#fde7d2',
    hillFar: '#cbd5e1',
    hillMid: '#93c5fd',
    ground: '#e2f1f8',
    roadBorder: '#64748b',
    roadSurface: '#475569',
    labelMuted: '#1e3a5f',
  },
};

export const ROADMAP_THEMES: Record<RoadmapThemeId, RoadmapThemePalette> = {
  football: {
    ...landscapes.daylight,
    id: 'football',
    label: 'Football Stadium',
    subtitle: 'Dodge defenders and score',
    swatch: 'repeating-linear-gradient(110deg, #15854e 0 9px, #22ae5e 9px 18px)',
    accent: '#34d399',
    skyZenith: '#1874e7',
    skyHorizon: '#b7edff',
    sunIntensity: 2.1,
    hemiIntensity: 1.2,
    fogDensity: 0.006,
    roadSurface: '#15804a',
    roadBorder: '#ecfdf5',
    hasWater: false,
  },
  track: {
    ...landscapes.sunset,
    id: 'track',
    label: 'Running Track',
    subtitle: 'Race around the oval',
    swatch: 'repeating-linear-gradient(115deg, #e45036 0 7px, #fed7aa 7px 9px)',
    accent: '#fd9848',
    skyZenith: '#5534ba',
    skyHorizon: '#ffc180',
    skyGround: '#66406d',
    fogColor: 0xffccb0,
    fogDensity: 0.006,
    sunColor: 0xffdbb9,
    sunIntensity: 2.15,
    hemiSky: 0xffe3ff,
    hemiGround: 0x604a86,
    hemiIntensity: 1.25,
    roadSurface: '#c2432c',
    roadBorder: '#fff7ed',
    hasWater: false,
  },
  ...landscapes,
};

export const ROADMAP_THEME_LIST = Object.values(ROADMAP_THEMES);

export const ROADMAP_ROAD_STYLES: { id: RoadmapRoadStyle; label: string; desc: string }[] = [
  { id: 'neon', label: 'Cyber', desc: 'Asphalt + glowing rails' },
  { id: 'stone', label: 'Stone', desc: 'Carved cobblestone path' },
  { id: 'wood', label: 'Timber', desc: 'Warm wooden bridge' },
  { id: 'obsidian', label: 'Obsidian', desc: 'Glossy dark steel' },
  { id: 'crystal', label: 'Crystal', desc: 'Translucent glass deck' },
  { id: 'gold', label: 'Champion', desc: 'Royal gold trim' },
];

export const ROADMAP_ENV_EFFECTS: { id: RoadmapEnvEffect; label: string }[] = [
  { id: 'aurora', label: 'Rich FX' },
  { id: 'fireflies', label: 'Particles' },
  { id: 'stars', label: 'Clear Sky' },
  { id: 'none', label: 'Minimal' },
];

export const ROADMAP_SPEEDS: { id: RoadmapAmbientSpeed; label: string; mult: number }[] = [
  { id: 'calm', label: 'Calm', mult: 0.5 },
  { id: 'normal', label: 'Normal', mult: 1.0 },
  { id: 'hyper', label: 'Hyper', mult: 1.85 },
];

export const ROADMAP_ACCENT_SWATCHES = [
  '#06b6d4',
  '#38bdf8',
  '#10b981',
  '#f59e0b',
  '#f43f5e',
  '#ec4899',
  '#8b5cf6',
  '#eab308',
];

export const ROADMAP_STORAGE_KEY = 'hh_roadmap_config_v1';

const VALID_ROAD_STYLES: RoadmapRoadStyle[] = ['neon', 'obsidian', 'crystal', 'gold', 'stone', 'wood'];

export function resolveRoadmapAccent(cfg: RoadmapConfig, avatarTone: string): string {
  if (cfg.accentMode === 'theme') return ROADMAP_THEMES[cfg.theme]?.accent || '#06b6d4';
  if (cfg.accentMode === 'custom' && /^#[0-9a-f]{6}$/i.test(cfg.accentColor)) return cfg.accentColor;
  return avatarTone || '#06b6d4';
}

export function sanitizeRoadmapConfig(raw: unknown): RoadmapConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_ROADMAP_CONFIG };
  const r = raw as Partial<RoadmapConfig>;
  const theme: RoadmapThemeId = r.theme && r.theme in ROADMAP_THEMES ? r.theme : 'ocean';
  const roadStyle: RoadmapRoadStyle = VALID_ROAD_STYLES.includes(r.roadStyle as RoadmapRoadStyle)
    ? (r.roadStyle as RoadmapRoadStyle)
    : 'neon';
  const envEffect: RoadmapEnvEffect = ['aurora', 'fireflies', 'stars', 'none'].includes(r.envEffect || '')
    ? (r.envEffect as RoadmapEnvEffect)
    : 'aurora';
  const accentMode: RoadmapAccentMode = ['avatar', 'theme', 'custom'].includes(r.accentMode || '')
    ? (r.accentMode as RoadmapAccentMode)
    : 'avatar';
  const ambientSpeed: RoadmapAmbientSpeed = ['calm', 'normal', 'hyper'].includes(r.ambientSpeed || '')
    ? (r.ambientSpeed as RoadmapAmbientSpeed)
    : 'normal';

  return {
    theme,
    accentMode,
    accentColor:
      typeof r.accentColor === 'string' && /^#[0-9a-f]{6}$/i.test(r.accentColor)
        ? r.accentColor
        : '#06b6d4',
    roadStyle,
    envEffect,
    showChevrons: typeof r.showChevrons === 'boolean' ? r.showChevrons : true,
    showPylons: typeof r.showPylons === 'boolean' ? r.showPylons : true,
    showGrid: typeof r.showGrid === 'boolean' ? r.showGrid : true,
    ambientSpeed,
  };
}
