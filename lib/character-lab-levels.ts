export const characterLabLevels = [1, 2, 3, 4, 5, 6] as const;
export type CharacterLabLevel = typeof characterLabLevels[number];

export function parseCharacterLabLevel(value: unknown): CharacterLabLevel | undefined {
  return characterLabLevels.find(level => String(level) === value);
}
