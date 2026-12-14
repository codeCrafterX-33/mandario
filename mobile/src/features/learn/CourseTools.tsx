import { useRouter, type Href } from "expo-router";
import { Headphones, PenLine } from "lucide-react-native";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";
import type { StudyScope } from "./courseRoutes";

const labs = [
  {
    label: "Listening", href: "/learn/hsk/listening", Icon: Headphones,
    scope: "HSK 1–6", title: "HSK Listening Lab", cta: "Open Listening Lab",
    description: "Practise real-world Mandarin conversations with comprehension checks, line-by-line replays, and Speaking Studio role-play.",
    colors: ["#214539", "#19352b", "#24201a"], stop: "0.6", button: "#b14a25",
  },
  {
    label: "Character Lab", href: "/learn/characters", Icon: PenLine,
    scope: "HSK 1 & 2 · HANDWRITING", title: "Character Lab", cta: "Open Character Lab",
    description: "Watch the stroke order, trace, and write from memory using characters from your HSK 1 and HSK 2 lessons.",
    colors: ["#603627", "#492b22", "#2d211c"], stop: "0.58", button: "#9b4327",
  },
] as const;

const tools = [
  { label: "Placement", href: "/learn/placement" },
  { label: "Quick Review", href: "/learn/quick-review" },
  ...labs,
  { label: "Revision", href: "/learn/revision" },
] as const;

function PracticeCard({ lab, course, onPress }: { lab: typeof labs[number]; course?: boolean; onPress: () => void }) {
  const { width, fontScale = 1 } = useWindowDimensions();
  const { Icon, scope, title, cta, colors, stop, button } = lab;
  const description = course && lab.label === "Listening"
    ? "Train your ear with real-world Mandarin conversations, guided line replays, transcript review, and Speaking Studio role-play."
    : course
    ? "Trace characters from your HSK 1 and HSK 2 lessons, then write them from memory."
    : lab.description;
  const stack = width < 360 || fontScale > 1.2;
  return (
    <Pressable accessible accessibilityRole="button" accessibilityLabel={`${title}, ${scope}. ${description}`}
      onPress={onPress} style={({ pressed }) => [styles.card, { backgroundColor: colors[1] }, course && lab.label === "Listening" && styles.darkBorder, pressed && styles.pressed]}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="labTone" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0" stopColor={colors[0]} />
              <Stop offset={stop} stopColor={colors[1]} />
              <Stop offset="1" stopColor={colors[2]} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#labTone)" />
        </Svg>
      </View>
      <View style={stack ? styles.stacked : styles.content}>
        <View style={styles.icon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Icon color="#f5d6a1" size={22} />
        </View>
        <View style={!stack && styles.copy}>
          <Text style={styles.scope}>{scope}</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.description}>{description}</Text>
        </View>
      </View>
      <View style={[styles.cta, { backgroundColor: button }]}><Text style={styles.ctaText}>{cta} →</Text></View>
    </Pressable>
  );
}

export function HskListeningBanner() {
  const router = useRouter();
  return <PracticeCard lab={labs[0]} course onPress={() => router.push(labs[0].href)} />;
}

export function CourseCharacterBanner({ track }: { track: StudyScope }) {
  const router = useRouter();
  return <PracticeCard lab={labs[1]} course onPress={() => router.push(track === "hsk-2"
    ? { pathname: "/learn/characters", params: { level: "2" } } : "/learn/characters")} />;
}

export function CourseTools({ track, showPracticeCards = false, belowRoadmap = false }: {
  track?: StudyScope; showPracticeCards?: boolean; belowRoadmap?: boolean;
}) {
  const router = useRouter();
  const destination = (href: Href): Href => {
    if (href === "/learn/quick-review" && track) return { pathname: href, params: { track } };
    if (href === "/learn/characters" && track === "hsk-2") return { pathname: href, params: { level: "2" } };
    return href;
  };
  const shortcuts = belowRoadmap
    ? tools.filter(tool => tool.label !== "Character Lab" && tool.label !== "Revision")
    : showPracticeCards ? tools.filter(tool => !("Icon" in tool))
    : track === "hsk" ? tools.filter(tool => tool.label !== "Listening") : tools;
  return (
    <>
      {showPracticeCards && labs.map(lab => (
        <PracticeCard key={lab.href} lab={lab} onPress={() => router.push(destination(lab.href))} />
      ))}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {shortcuts.map(({ label, href }) => (
          <Pressable key={label} accessibilityRole="button" style={styles.pill} onPress={() => router.push(destination(href))}>
            <Text style={styles.label}>{label}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    width: "100%", maxWidth: 780, alignSelf: "center", padding: 18, gap: 14, overflow: "hidden",
    borderRadius: 18, borderWidth: 1, borderColor: "rgba(36,32,26,.32)",
  },
  darkBorder: { borderColor: "rgba(245,214,161,.42)" },
  pressed: { borderColor: "#f5d6a1" },
  content: { flexDirection: "row", alignItems: "center", gap: 14 },
  stacked: { gap: 10 },
  icon: {
    width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(245,214,161,.16)", borderColor: "rgba(245,214,161,.42)", borderWidth: 1,
  },
  copy: { flex: 1 },
  scope: { fontFamily: FONTS.monoBold, fontSize: 11, letterSpacing: 1, color: "#f5d6a1", marginBottom: 4 },
  title: { fontFamily: "Georgia", fontSize: 22, color: "#fffaf0" },
  description: { fontFamily: FONTS.outfit, fontSize: 14, lineHeight: 21, color: "rgba(255,250,240,.84)", marginTop: 5 },
  cta: {
    alignSelf: "flex-start", maxWidth: "100%", minHeight: 44, justifyContent: "center",
    paddingVertical: 10, paddingHorizontal: 18, borderRadius: RADII.pill,
  },
  ctaText: { fontFamily: FONTS.outfitSemiBold, fontSize: 14, color: "#fffaf0", textAlign: "center" },
  row: { gap: SPACING.sm, paddingVertical: 2 },
  pill: { minHeight: 44, justifyContent: "center", paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADII.pill, borderWidth: 1, borderColor: PAPER_THEME.border, backgroundColor: PAPER_THEME.card },
  label: { fontFamily: FONTS.monoMedium, fontSize: 12, color: PAPER_THEME.ink },
});
