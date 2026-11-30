import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#18181b",
        paper: "#faf7f2",
        vermilion: {
          50: "#fdf3f1",
          100: "#fbe3df",
          200: "#f7cbc4",
          300: "#f0a69b",
          400: "#e57363",
          500: "#c83e2b",
          600: "#b53321",
          700: "#972718",
          800: "#7d2317",
          900: "#682219",
        },
        jade: {
          50: "#effaf6",
          100: "#d8f2e8",
          200: "#b4e4d3",
          500: "#24826b",
          600: "#1f6f5b",
          700: "#195a4a",
        },
      },
      fontFamily: {
        sans: ["system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"],
        serif: ["var(--font-instrument)", "Georgia", "serif"],
        mono: ["var(--font-jetbrains-mono)", '"JetBrains Mono"', "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
