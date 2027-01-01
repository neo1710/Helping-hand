export const interactions = {
  wave: { label: 'Wave', content: '👋 Wave together', sender: 'Wave', receiver: 'Wave', delay: 0.8 },
  cheer: { label: 'Cheer', content: '🎉 Cheer together', sender: 'Clap', receiver: 'Achievement', delay: 0.45 },
  dance: { label: 'Dance', content: '✨ Dance together', sender: 'Dance', receiver: 'Dance', delay: 0 },
} as const;

export type Interaction = keyof typeof interactions;
export function isInteraction(value: unknown): value is Interaction {
  return typeof value === 'string' && Object.hasOwn(interactions, value);
}
