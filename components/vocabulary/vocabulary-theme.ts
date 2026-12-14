import { carouselPalette } from "../../lib/vocabulary-carousel";

export type LevelTheme = {
  bg: string;
  accent: string;
};

export function themeForLevel(hskLevel: number): LevelTheme {
  const { start, end, accent, glow } = carouselPalette(hskLevel);
  const rgb = [1, 3, 5].map(i => parseInt(accent.slice(i, i + 2), 16)).join(", ");
  return {
    bg: `radial-gradient(circle at 86% 16%, rgba(${rgb}, ${glow}), transparent 54%), linear-gradient(135deg, ${start} 0%, ${end} 100%)`,
    accent,
  };
}
