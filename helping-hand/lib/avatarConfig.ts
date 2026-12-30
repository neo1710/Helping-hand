export const faceControls = {
  faceWidth: 'Face width',
  jawWidth: 'Jaw width',
  chin: 'Chin definition',
  cheeks: 'Cheek fullness',
  eyeSize: 'Eye size',
  spacing: 'Eye spacing',
  nose: 'Nose projection',
  lips: 'Lip fullness',
} as const;
export const bodyControls = {
  height: 'Height',
  shoulders: 'Shoulders',
  waist: 'Waist',
  hips: 'Hips',
  build: 'Build',
  limbs: 'Limb length',
} as const;
export const controls = { ...bodyControls, ...faceControls };
export type Dial = keyof typeof controls;
export type Sculpt = Partial<Record<Dial, number>>;
export interface AvatarV4 {
  version?: number;
  sculpt?: Sculpt;
}
export const poses = [
  'Idle',
  'Wave',
  'Thumbs up',
  'Peace',
  'Clap',
  'Heart',
  'Thinking',
  'Confident',
  'Jump',
  'Dance',
  'Celebrate',
  'Victory',
  'Bow',
  'Achievement',
  'Fist pump',
  'Sad',
  'Sit',
  'Point',
  'Determined',
  'Walk',
  'Run',
] as const;
export type Pose = (typeof poses)[number];
export const duration = (pose: string) =>
  pose === 'Wave' ? 2.8 : pose === 'Jump' ? 1.3 : pose === 'Achievement' ? 3.6 : 3.2;

export function dial(s: Sculpt | undefined, key: Dial) {
  const n = s?.[key];
  return typeof n === 'number' && Number.isFinite(n) ? Math.max(-1, Math.min(1, n)) : 0;
}

// V1–3 stored flat selections. Keep their IDs and interpret absent adjustments as neutral.
export function migrateAvatar<T extends AvatarV4>(raw: T) {
  const sculpt: Sculpt = {};
  for (const key of Object.keys(controls) as Dial[]) {
    const value = dial(raw.sculpt, key);
    if (value) sculpt[key] = value;
  }
  return { ...raw, version: 4, sculpt };
}
