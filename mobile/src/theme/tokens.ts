/**
 * Mandario 1:1 Web Design Tokens
 * Mirrors:
 *  - tailwind.config.ts & app/globals.css (Paper & Ink Editorial)
 *  - components/home/litho.css (LITHO Dark Editorial)
 *  - components/hsk/hsk-novu.css (NOVU Editorial)
 */

export const PAPER_THEME = {
  bg: "#faf7f2",
  card: "rgba(255, 255, 255, 0.84)",
  cardSolid: "#ffffff",
  ink: "#18181b",
  muted: "#52525b",
  subtle: "#71717a",
  border: "rgba(24, 24, 27, 0.10)",
  borderStrong: "rgba(24, 24, 27, 0.18)",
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
  amber: {
    50: "#fffbeb",
    500: "#d97706",
    700: "#b45309",
  },
  blue: {
    50: "#eff6ff",
    500: "#2563eb",
    700: "#1d4ed8",
  },
} as const;

export const LITHO_THEME = {
  bg: "#120f0b",
  header: "#0c0a07",
  surface: "rgba(244, 236, 226, 0.06)",
  surfaceElevated: "rgba(244, 236, 226, 0.10)",
  text: "#f4ece2",
  muted: "#b9a993",
  body: "#d9ccb9",
  border: "rgba(244, 236, 226, 0.14)",
  accent: "#c83e2b",
  dot: "rgba(244, 236, 226, 0.08)",
} as const;

export const NOVU_THEME = {
  tapInk: "#28261f",
  tapHand: "#fff8ea",
  tapRing: "#bd4938",
  bg: "#e9e6e1",
  ink: "#0b0b0b",
  mute: "#77736d",
  pill: "rgba(255, 255, 255, 0.42)",
  pillSolid: "#f4f2ee",
  line: "rgba(11, 11, 11, 0.14)",
  accent: "#e44747",
} as const;

export const FONTS = {
  serif: "InstrumentSerif_400Regular",
  serifItalic: "InstrumentSerif_400Regular_Italic",
  mono: "JetBrainsMono_400Regular",
  monoMedium: "JetBrainsMono_500Medium",
  monoBold: "JetBrainsMono_700Bold",
  archivo: "Archivo_400Regular",
  archivoSemiBold: "Archivo_600SemiBold",
  archivoBold: "Archivo_700Bold",
  archivoBlack: "Archivo_900Black",
  outfit: "Outfit_400Regular",
  outfitMedium: "Outfit_500Medium",
  outfitSemiBold: "Outfit_600SemiBold",
  outfitBold: "Outfit_700Bold",
} as const;

export const COURSE_COLORS = {
  coral: { bg: "#fdf3f1", border: "#f7cbc4", text: "#b53321", dot: "#c83e2b" },
  jade: { bg: "#effaf6", border: "#b4e4d3", text: "#195a4a", dot: "#24826b" },
  blue: { bg: "#eff6ff", border: "#bfdbfe", text: "#1d4ed8", dot: "#2563eb" },
  amber: { bg: "#fffbeb", border: "#fde68a", text: "#b45309", dot: "#d97706" },
} as const;

// Equal outer controls keep screen titles centered, including on compact phones.
export const HEADER_TARGET = 48;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const RADII = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
} as const;

// HSK Listening Lab — the tape / transcript palette in app/learn/hsk/listening/listening.css.
export const LISTENING_THEME = {
  backdrop: "#e7dac5",
  ink: "#29251e",
  muted: "#685f52",
  paper: "#fffaf0",
  margin: "#f5efe3",
  card: "#fffdf7",
  rule: "#d6ccbb",
  control: "#9c9888",
  jade: "#254e41",
  sage: "#e2e9dd",
  sageBorder: "#b5cbb8",
  clay: "#a85124",
  clayBorder: "#8f421b",
  night: "#241e18",
  ivory: "#fff9ea",
  honey: "#f5d6a1",
  tape: "#eee4d1",
  tapeBorder: "#c9bda7",
  tapeEdge: "#b8aa91",
  spool: "#39382f",
  missed: "#8a4b14",
  missedBg: "#fdf2e4",
  wrong: "#943828",
  tones: ["", "#c0392b", "#b76312", "#257447", "#2854a8", "#766456"],
} as const;
