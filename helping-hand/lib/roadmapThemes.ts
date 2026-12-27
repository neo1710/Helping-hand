export type RoadmapThemeId = 'ocean' | 'sunset' | 'aurora' | 'sakura' | 'volcanic' | 'daylight';
export type RoadmapRoadStyle = 'neon' | 'obsidian' | 'crystal' | 'gold';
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

export interface RoadmapThemePalette {
  id: RoadmapThemeId;
  label: string;
  swatch: string; // CSS gradient preview
  isLight: boolean;
  accent: string;
  bgHex: number;
  fogDensity: number;
  floorColor: number;
  mountainColor: number;
  gridPrimary: number;
  gridSecondary: number;
  auroraPrimary: number;
  auroraSecondary: number;
  starColor: number;
  sunColor: number;
  bottomGlowColor: number;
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

export const ROADMAP_THEMES: Record<RoadmapThemeId, RoadmapThemePalette> = {
  ocean: {
    id: 'ocean',
    label: 'Ocean Night',
    swatch: 'linear-gradient(135deg, #041016, #0891b2, #14b8a6)',
    isLight: false,
    accent: '#06b6d4',
    bgHex: 0x041016,
    fogDensity: 0.014,
    floorColor: 0x05141c,
    mountainColor: 0x071d27,
    gridPrimary: 0x0f4c5c,
    gridSecondary: 0x082330,
    auroraPrimary: 0x06b6d4,
    auroraSecondary: 0x2dd4bf,
    starColor: 0xe0f2fe,
    sunColor: 0xfff5ea,
    bottomGlowColor: 0x14b8a6,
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
  sunset: {
    id: 'sunset',
    label: 'Solar Dusk',
    swatch: 'linear-gradient(135deg, #1b0f26, #f43f5e, #f59e0b)',
    isLight: false,
    accent: '#f59e0b',
    bgHex: 0x170d1f,
    fogDensity: 0.013,
    floorColor: 0x1c0f21,
    mountainColor: 0x2d1633,
    gridPrimary: 0x9f1239,
    gridSecondary: 0x3b1838,
    auroraPrimary: 0xf43f5e,
    auroraSecondary: 0xfbbf24,
    starColor: 0xffedd5,
    sunColor: 0xffd199,
    bottomGlowColor: 0xf43f5e,
    skyTop: '#11071a',
    skyMid: '#241029',
    skyBot: '#57203a',
    hillFar: '#2e1430',
    hillMid: '#231026',
    ground: '#180a1c',
    roadBorder: '#0d0512',
    roadSurface: '#2e1c36',
    labelMuted: '#c084a1',
  },
  aurora: {
    id: 'aurora',
    label: 'Arctic Aurora',
    swatch: 'linear-gradient(135deg, #031512, #10b981, #38bdf8)',
    isLight: false,
    accent: '#10b981',
    bgHex: 0x041210,
    fogDensity: 0.013,
    floorColor: 0x051a18,
    mountainColor: 0x0a2926,
    gridPrimary: 0x059669,
    gridSecondary: 0x063029,
    auroraPrimary: 0x10b981,
    auroraSecondary: 0x38bdf8,
    starColor: 0xd1fae5,
    sunColor: 0xecfdf5,
    bottomGlowColor: 0x10b981,
    skyTop: '#020b0b',
    skyMid: '#051a17',
    skyBot: '#0b352d',
    hillFar: '#082420',
    hillMid: '#0b2d27',
    ground: '#051815',
    roadBorder: '#020c0a',
    roadSurface: '#0f302c',
    labelMuted: '#6ee7b7',
  },
  sakura: {
    id: 'sakura',
    label: 'Sakura Dream',
    swatch: 'linear-gradient(135deg, #1a102b, #ec4899, #c084fc)',
    isLight: false,
    accent: '#ec4899',
    bgHex: 0x160e24,
    fogDensity: 0.013,
    floorColor: 0x1c122e,
    mountainColor: 0x2b1d42,
    gridPrimary: 0xa21caf,
    gridSecondary: 0x311d4a,
    auroraPrimary: 0xec4899,
    auroraSecondary: 0xa78bfa,
    starColor: 0xfce7f3,
    sunColor: 0xfdf2f8,
    bottomGlowColor: 0xc084fc,
    skyTop: '#0f081c',
    skyMid: '#211338',
    skyBot: '#472159',
    hillFar: '#281740',
    hillMid: '#211235',
    ground: '#160c26',
    roadBorder: '#0c0617',
    roadSurface: '#2e1f47',
    labelMuted: '#d8b4fe',
  },
  volcanic: {
    id: 'volcanic',
    label: 'Volcanic Ember',
    swatch: 'linear-gradient(135deg, #140808, #dc2626, #f97316)',
    isLight: false,
    accent: '#f97316',
    bgHex: 0x140808,
    fogDensity: 0.015,
    floorColor: 0x1c0b0a,
    mountainColor: 0x291110,
    gridPrimary: 0xea580c,
    gridSecondary: 0x3b130e,
    auroraPrimary: 0xef4444,
    auroraSecondary: 0xf97316,
    starColor: 0xfed7aa,
    sunColor: 0xffedd5,
    bottomGlowColor: 0xef4444,
    skyTop: '#0d0404',
    skyMid: '#1f0b09',
    skyBot: '#4a1811',
    hillFar: '#290f0c',
    hillMid: '#1f0b0a',
    ground: '#150707',
    roadBorder: '#0a0303',
    roadSurface: '#2d1a18',
    labelMuted: '#fdba74',
  },
  daylight: {
    id: 'daylight',
    label: 'Sky Horizon',
    swatch: 'linear-gradient(135deg, #e0f2fe, #38bdf8, #0d9488)',
    isLight: true,
    accent: '#0284c7',
    bgHex: 0xdbeafe,
    fogDensity: 0.0085,
    floorColor: 0xcce3ec,
    mountainColor: 0x93b7c9,
    gridPrimary: 0x0284c7,
    gridSecondary: 0x94b8cc,
    auroraPrimary: 0x38bdf8,
    auroraSecondary: 0x2dd4bf,
    starColor: 0xffffff,
    sunColor: 0xffffff,
    bottomGlowColor: 0x7dd3fc,
    skyTop: '#7dd3fc',
    skyMid: '#bae6fd',
    skyBot: '#e0f2fe',
    hillFar: '#9ec5d8',
    hillMid: '#b5d4e2',
    ground: '#cae1ea',
    roadBorder: '#64748b',
    roadSurface: '#334155',
    labelMuted: '#334155',
  },
};

export const ROADMAP_THEME_LIST = Object.values(ROADMAP_THEMES);

export const ROADMAP_ROAD_STYLES: { id: RoadmapRoadStyle; label: string; desc: string }[] = [
  { id: 'neon', label: 'Cyber', desc: 'Asphalt + neon rails' },
  { id: 'obsidian', label: 'Obsidian', desc: 'Glossy dark metal' },
  { id: 'crystal', label: 'Crystal', desc: 'Translucent glass' },
  { id: 'gold', label: 'Champion', desc: 'Royal gold trim' },
];

export const ROADMAP_ENV_EFFECTS: { id: RoadmapEnvEffect; label: string }[] = [
  { id: 'aurora', label: 'Aurora' },
  { id: 'fireflies', label: 'Fireflies' },
  { id: 'stars', label: 'Stars' },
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

export function resolveRoadmapAccent(cfg: RoadmapConfig, avatarTone: string): string {
  if (cfg.accentMode === 'theme') return ROADMAP_THEMES[cfg.theme]?.accent || '#06b6d4';
  if (cfg.accentMode === 'custom' && /^#[0-9a-f]{6}$/i.test(cfg.accentColor)) return cfg.accentColor;
  return avatarTone || '#06b6d4';
}

export function sanitizeRoadmapConfig(raw: unknown): RoadmapConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_ROADMAP_CONFIG };
  const r = raw as Partial<RoadmapConfig>;
  const theme: RoadmapThemeId = r.theme && r.theme in ROADMAP_THEMES ? r.theme : 'ocean';
  const roadStyle: RoadmapRoadStyle = ['neon', 'obsidian', 'crystal', 'gold'].includes(r.roadStyle || '')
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
    accentColor: typeof r.accentColor === 'string' && /^#[0-9a-f]{6}$/i.test(r.accentColor) ? r.accentColor : '#06b6d4',
    roadStyle,
    envEffect,
    showChevrons: typeof r.showChevrons === 'boolean' ? r.showChevrons : true,
    showPylons: typeof r.showPylons === 'boolean' ? r.showPylons : true,
    showGrid: typeof r.showGrid === 'boolean' ? r.showGrid : true,
    ambientSpeed,
  };
}
