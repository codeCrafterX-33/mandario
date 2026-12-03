export type LevelTheme = {
  bg: string;
  accent: string;
};

export function themeForLevel(hskLevel: number): LevelTheme {
  if (hskLevel === 1) {
    return {
      bg: "radial-gradient(circle at 86% 16%, rgba(52, 211, 153, 0.34), transparent 54%), linear-gradient(135deg, #0d3a2f 0%, #0f1822 100%)",
      accent: "#34d399",
    };
  }
  if (hskLevel === 2) {
    return {
      bg: "radial-gradient(circle at 86% 16%, rgba(251, 191, 36, 0.36), transparent 54%), linear-gradient(135deg, #3f290b 0%, #1a1714 100%)",
      accent: "#fbbf24",
    };
  }
  if (hskLevel === 3) {
    return {
      bg: "radial-gradient(circle at 86% 16%, rgba(96, 165, 250, 0.36), transparent 54%), linear-gradient(135deg, #132c52 0%, #0f172a 100%)",
      accent: "#60a5fa",
    };
  }
  if (hskLevel === 4) {
    return {
      bg: "radial-gradient(circle at 86% 16%, rgba(244, 114, 182, 0.34), transparent 54%), linear-gradient(135deg, #321847 0%, #151828 100%)",
      accent: "#f472b6",
    };
  }
  return {
    bg: "radial-gradient(circle at 86% 16%, rgba(94, 234, 212, 0.3), transparent 54%), linear-gradient(135deg, #134e4a 0%, #162235 100%)",
    accent: "#5eead4",
  };
}
