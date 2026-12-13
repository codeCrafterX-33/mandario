import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing, useAnimatedReaction, useAnimatedStyle,
  useSharedValue, withTiming, type SharedValue,
} from "react-native-reanimated";
import { useRouter } from "expo-router";
import { StudyMenu } from "@/components/StudyMenu";
import { FONTS, LITHO_THEME as theme } from "@/theme/tokens";
import { LithoMarquee, type MarqueeItem } from "./LithoMarquee";
import { LithoWord } from "./LithoWord";

const curriculum = [
  ["HSK Exams", "HSK 1–6 Timed Mocks", "Real Exam Simulation", "Accuracy by Section"],
  ["Listening", "Mandarin Recordings", "Normal or Slower Playback", "Dialogue Comprehension"],
  ["Vocabulary", "Interactive Flashcards", "Practice With or Without Pinyin", "Quick Recall Quizzes"],
  ["Grammar", "Sentence Structure Drills", "Measure Word Mastery", "Detailed Explanations"],
];
const level = (n: number, role: string): MarqueeItem => ({
  label: "HSK " + n, role, href: "/hsk-exams/level-" + n, outline: n % 2 === 0,
});
const pathway = [
  [level(1, "150 Core Words"), level(2, "300 Words"), level(3, "600 Words"), level(4, "1,200 Words")],
  [
    { label: "Listening", role: "Audio Drills", href: "/quizzes" },
    { label: "Vocabulary", role: "Flashcards", href: "/(tabs)/vocabulary", outline: true },
    { label: "Reading", role: "Passage Practice", href: "/quizzes" },
    { label: "Grammar", role: "Pattern Review", href: "/quizzes", outline: true },
  ],
  [
    level(5, "2,500 Words"), level(6, "5,000+ Words"),
    { label: "Your Dashboard", role: "Track Progress", href: "/(tabs)/profile" },
    { label: "Free Mock", role: "Start Today", href: "/exam/free-hsk-1-mock", outline: true },
  ],
];
const mastery = [true, false].map(outline => ({ label: "HSK Mastery", role: "", href: "", outline }));

export function LithoHomeHeader({ top, signedIn, configured, onHome, onPlan }: {
  top: number; signedIn: boolean; configured: boolean; onHome: () => void; onPlan: () => void;
}) {
  const router = useRouter();
  return (
    <View style={[s.header, { paddingTop: top + 6 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Mandario home" onPress={onHome} style={s.logo}>
        <Text style={s.wordmark} numberOfLines={1} adjustsFontSizeToFit>MANDARI</Text>
        <View style={s.o} />
      </Pressable>
      {signedIn ? (
        <Pressable accessibilityRole="button" style={s.headerLink} onPress={onPlan}>
          <Text style={s.headerText}>My plan ↓</Text>
        </Pressable>
      ) : configured ? (
        <>
          <Pressable accessibilityRole="button" style={s.headerLink} onPress={() => router.push("/sign-in")}>
            <Text style={s.headerText}>Sign in</Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={s.headerLink} onPress={() => router.push("/sign-up")}>
            <Text style={s.join}>Join ↗</Text>
          </Pressable>
        </>
      ) : <Text style={s.preview}>PREVIEW</Text>}
      <StudyMenu color={theme.text} />
    </View>
  );
}

// Retain the web's one-shot 65% threshold and 80pt rise. Stagger *lines*
// rather than splitting accessible text into individual native glyph nodes.
function Line({ time, delay, children }: {
  time: SharedValue<number>; delay: number; children: React.ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, (time.value - delay) / 500));
    const remaining = (1 - t) ** 4;
    return { opacity: 1 - remaining, transform: [{translateY: 80 * remaining}] };
  });
  return <Animated.View style={style}>{children}</Animated.View>;
}

function Reveal({ scroll, top, height, stagger, reduced, children }: {
  scroll: SharedValue<number>; top: SharedValue<number>; height: number;
  stagger: number; reduced: boolean; children: React.ReactNode;
}) {
  const y = useSharedValue(Infinity);
  const time = useSharedValue(0);
  const shown = useSharedValue(false);
  const count = React.Children.count(children);
  useAnimatedReaction(
    () => !reduced && top.value + y.value <= scroll.value + height * 0.65,
    visible => {
      if (!visible || shown.value) return;
      shown.value = true;
      time.value = withTiming(500 + stagger, {duration: 500 + stagger, easing: Easing.linear});
    },
  );
  return (
    <View style={s.group} onLayout={e => { y.value = e.nativeEvent.layout.y; }}>
      {reduced ? children : React.Children.map(children, (child, i) => (
        <Line time={time} delay={i * stagger / Math.max(1, count - 1)}>{child}</Line>
      ))}
    </View>
  );
}

export function LithoLanding({ scroll, width, height, top, reduced }: {
  scroll: SharedValue<number>; width: number; height: number; top: number; reduced: boolean;
}) {
  const router = useRouter();
  const craft = useSharedValue(Infinity);
  const guild = useSharedValue(Infinity);
  const push = (href: string) => router.push(href);
  // Archivo Black's three advances total 13.76 em, plus two 0.25 em spaces.
  const titleSize = Math.min(72, (width - 32) / 14.55);
  const safeBottom = Math.min(width * 0.26, height * 0.32) + height * 0.42;

  return (
    <>
      <View style={[s.hero, {minHeight: height}]}>
        <View style={{ minHeight: safeBottom, paddingTop: top + 80 }}>
          <View style={s.shortcuts}>
            <Pressable style={[s.shortcut, s.primary]} accessibilityRole="button" onPress={() => push("/(tabs)/learn")}>
              <Text style={[s.label, { color: theme.bg }]}>Learn Chinese →</Text>
            </Pressable>
            <Pressable style={s.shortcut} accessibilityRole="button" onPress={() => push("/learn/hsk/listening")}>
              <Text style={s.label}>Listening Lab →</Text>
            </Pressable>
          </View>
        </View>
        <View>
          <View accessible accessibilityLabel="MASTER REAL MANDARIN" accessibilityRole="header"
            style={[s.title, {gap: titleSize * 0.25}]}>
            <LithoWord label="MASTER" size={titleSize} />
            <LithoWord label="REAL" size={titleSize} outline />
            <LithoWord label="MANDARIN" size={titleSize} />
          </View>
          <Text style={s.description}>
            Practice <Text style={s.strong}>Mandarin tones and vocabulary</Text>, listen to conversations,
            and get ready for test day with <Text style={s.strong}>timed HSK mock exams.</Text>
          </Text>
          <View style={s.actions}>
            <Pressable style={s.action} accessibilityRole="button" onPress={() => push("/(tabs)/exams")}>
              <Text style={s.cta}>Take a Free HSK Mock</Text><Text style={s.label}>→</Text>
            </Pressable>
            <Pressable style={s.action} accessibilityRole="button" onPress={() => push("/(tabs)/vocabulary")}>
              <Text style={s.cta}>Practice Vocabulary</Text><Text style={s.label}>→</Text>
            </Pressable>
          </View>
        </View>
      </View>
      <View style={[s.craft, {minHeight: height}]} onLayout={e => { craft.value = e.nativeEvent.layout.y; }}>
        <LithoMarquee headline items={mastery} durationMs={30000} onPressItem={push} />
        <View style={{height: Math.min(216, height * 0.26)}} />
        {curriculum.map(([title, ...items]) => (
          <Reveal key={title} scroll={scroll} top={craft} height={height} stagger={400} reduced={reduced}>
            <Text style={s.topic} accessibilityRole="header">{title}</Text>
            {items.map(text => <Text style={s.item} key={text}>{text}</Text>)}
          </Reveal>
        ))}
      </View>
      <View style={[s.guild, {minHeight: height}]} onLayout={e => { guild.value = e.nativeEvent.layout.y; }}>
        <Reveal scroll={scroll} top={guild} height={height} stagger={1200} reduced={reduced}>
          <View accessible accessibilityLabel="Our Chinese pathway" accessibilityRole="header">
            <LithoWord label="OUR" size={36} />
            <LithoWord label="CHINESE" size={36} outline />
            <LithoWord label="PATHWAY" size={36} />
          </View>
          <Text style={s.pathway}>
            Choose your level from <Text style={s.strong}>HSK 1</Text> to <Text style={s.strong}>HSK 6</Text>.
            Study new words in context, then try a <Text style={s.strong}>timed practice exam.</Text>
          </Text>
        </Reveal>
        {pathway.map((items, i) => (
          <LithoMarquee key={i} items={items} reverse={i === 1} durationMs={[32000, 35000, 30000][i]} onPressItem={push} />
        ))}
      </View>
    </>
  );
}

const s = StyleSheet.create({
  header: {
    position: "absolute", top: 0, left: 0, right: 0, zIndex: 2, paddingBottom: 6, paddingHorizontal: 14,
    flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: theme.header,
  },
  logo: { flex: 1, flexDirection: "row", alignItems: "center", gap: 2, minHeight: 44 },
  wordmark: { flexShrink: 1, fontFamily: FONTS.archivoBlack, fontSize: 18, letterSpacing: 2, color: theme.text },
  o: { width: 14, height: 14, borderRadius: 7, backgroundColor: theme.text },
  headerLink: { minHeight: 44, justifyContent: "center" },
  headerText: { fontFamily: FONTS.outfitSemiBold, fontSize: 14, color: theme.text },
  join: { fontFamily: FONTS.outfitSemiBold, fontSize: 14, color: theme.bg, backgroundColor: theme.text, borderRadius: 8, overflow: "hidden", padding: 8 },
  preview: { fontFamily: FONTS.monoBold, fontSize: 11, color: theme.muted, letterSpacing: 1.2 },
  hero: { justifyContent: "space-between", gap: 24, paddingBottom: 64, paddingHorizontal: 16 },
  shortcuts: { flexDirection: "row", gap: 10 },
  shortcut: { flex: 1, justifyContent: "center", minHeight: 44, padding: 8, borderWidth: 1, borderRadius: 8, backgroundColor: "#211b14", borderColor: "#81725e" },
  primary: { borderColor: theme.text, backgroundColor: theme.text },
  label: { textAlign: "center", fontFamily: FONTS.outfitBold, color: theme.text, fontSize: 14 },
  title: { alignSelf: "center", flexDirection: "row", alignItems: "center", marginBottom: 4 },
  description: { maxWidth: 560, fontFamily: FONTS.outfit, fontSize: 20, lineHeight: 27, color: theme.body },
  strong: { fontFamily: FONTS.outfitSemiBold, color: theme.text },
  actions: { flexDirection: "row", gap: 16, marginTop: 24 },
  action: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 5, minHeight: 44, borderBottomWidth: 1, borderColor: "#f4ece273" },
  cta: { flexShrink: 1, fontFamily: FONTS.outfitSemiBold, fontSize: 12, color: theme.text, textTransform: "uppercase", letterSpacing: 0.55 },
  craft: { paddingVertical: 96, gap: 40, justifyContent: "center" },
  group: { paddingHorizontal: 16, gap: 10 },
  topic: { fontFamily: FONTS.archivoSemiBold, fontSize: 32, lineHeight: 39, color: theme.text, paddingBottom: 14, marginBottom: 6, borderBottomWidth: 1, borderColor: theme.text },
  item: { fontFamily: FONTS.outfit, fontSize: 17, lineHeight: 24, color: theme.muted },
  guild: { justifyContent: "center", paddingVertical: 80, gap: 36 },
  pathway: { marginTop: 6, marginBottom: 28, maxWidth: 460, alignSelf: "center", textAlign: "center", fontFamily: FONTS.outfit, fontSize: 18, lineHeight: 24, color: theme.body },
});
