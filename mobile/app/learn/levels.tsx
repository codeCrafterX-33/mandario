import { FixedStudyHeader } from "@/components/FixedStudyHeader";
import { usePreviousPage } from "@/components/usePreviousPage";
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import {
  BookShelfHero,
  type ShelfBookItem,
} from "@/features/learn/BookShelfHero";
import { LaoshiMascot } from "@/components/LaoshiMessage";
import { CourseTools, HskListeningBanner } from "@/features/learn/CourseTools";
import { ContinueLearning } from "@/features/learn/ContinueLearning";
import { buildHskVolumes } from "@/features/learn/courseRoutes";
import { useCourseLibrary } from "@/features/learn/useCourseLibrary";
import { HEADER_TARGET, FONTS, SPACING } from "@/theme/tokens";

// Match the six published HskLevelsLanding covers. Counts come from the live catalog.
const covers = [
  {
    chinese: "实用汉语 一级",
    pinyin: "HSK 1 · 150 words",
    title: "Mandario HSK 1",
    subtitle:
      "Greetings, numbers, clock times, family, neighborhood spots, and daily essentials.",
    color: "coral",
    goals: [
      "150 core HSK 1 words across 12 real-world missions",
      "Studio-clear native Mandarin audio with 4-tone pronunciation labs",
      "Interactive stroke practice, sentence builders & checkpoints",
    ],
  },
  {
    chinese: "实用汉语 二级",
    pinyin: "HSK 2 · 300 words",
    title: "Mandario HSK 2",
    subtitle:
      "Everyday comparisons, travel plans, health, hobbies, and natural compound sentences.",
    color: "jade",
    goals: [
      "300 cumulative HSK 2 words & everyday comparisons",
      "Travel, shopping, health, and weekend conversations",
      "Listening, writing and unit checkpoints",
    ],
  },
  {
    chinese: "实用汉语 三级",
    pinyin: "HSK 3 · 600 words",
    title: "Mandario HSK 3",
    subtitle:
      "Intermediate conversation, 把/被 structures, directional complements, and work life.",
    color: "blue",
    goals: [
      "600 cumulative HSK 3 words & intermediate grammar",
      "把 / 被 sentences and directional complements",
      "Listening, writing and unit checkpoints",
    ],
  },
  {
    chinese: "实用汉语 四级",
    pinyin: "HSK 4 · 1,200 words",
    title: "Mandario HSK 4",
    subtitle:
      "Fluent opinions, idiomatic connectors, workplace discussions, and longer reading.",
    color: "amber",
    goals: [
      "1,200 cumulative words & idiomatic connectors",
      "Workplace, culture, and opinion discussions",
      "600 official HSK 4 words across 5 units",
    ],
  },
  {
    chinese: "实用汉语 五级",
    pinyin: "HSK 5 · Advanced",
    title: "Mandario HSK 5",
    subtitle:
      "Compare near-synonyms, read longer texts, and choose words that suit the context.",
    color: "coral",
    goals: [
      "HSK 5 target: 2,500 words across levels 1–5",
      "Long-form reading, essays, and formal register",
      "Listen for the details that support a point of view",
    ],
  },
  {
    chinese: "实用汉语 六级",
    pinyin: "HSK 6 · Mastery",
    title: "Mandario HSK 6",
    subtitle:
      "Interpret advanced texts, recognize an author’s stance, and practise summarizing.",
    color: "blue",
    goals: [
      "HSK 6 target: 5,000+ words across levels 1–6",
      "Read and summarize an account in your own words",
      "Distinguish evidence, inference, and opinion",
    ],
  },
] as const;

export default function HskLevelsScreen() {
  const router = useRouter();
  const previous = usePreviousPage("HSK Levels");
  const { data, isError, isFetching, refetch, study, resume, lastStudied } = useCourseLibrary("hsk");
  const books: ShelfBookItem[] = buildHskVolumes(data?.tracks ?? []).map(
    ({ slug, volume }, index) => ({
      ...covers[index],
      slug,
      number: index + 1,
      unitNumber: index + 1,
      stepCount: volume.ready,
      totalLessons: volume.total,
      volume: true,
    }),
  );
  return (
    <View style={styles.root}>
      <FixedStudyHeader topPadding={SPACING.lg} color="#f6efe0">
        <Pressable accessibilityRole="button" style={styles.headerBack} onPress={previous.goBack}>
          <Text style={styles.backText}><Text style={styles.arrow}>←</Text> {previous.label}</Text>
        </Pressable>
      </FixedStudyHeader>
      <ScrollView contentContainerStyle={styles.content}>
        <ContinueLearning study={study} track="hsk" />
        {isError && (
          <Pressable
            accessibilityRole="button"
            disabled={isFetching}
            style={styles.back}
            onPress={() => void refetch()}
          >
            <Text style={styles.link}>
              {isFetching
                ? "Retrying…"
                : data
                  ? "Showing saved lesson counts. Refresh"
                  : "Couldn’t reach the course library. Check your connection and try again."}
            </Text>
          </Pressable>
        )}
        <BookShelfHero
          volumes
          lessons={books}
          initialSlug={lastStudied?.track ?? resume?.track}
          lastStudiedSlug={lastStudied?.track}
          topBadge="MANDARIO HSK 2.0 SERIES"
          brandZh="实用汉语 · HSK 1–6"
          liveBadge={
            data && books.every((book) => book.stepCount != null)
              ? `${books.reduce((count, book) => count + (book.stepCount ?? 0), 0)} LESSONS AVAILABLE`
              : undefined
          }
          onSelectLesson={(track) =>
            router.push({
              pathname: "/learn/books",
              params: { track, from: "levels" },
            })
          }
        />
        <View style={styles.footer}>
          <HskListeningBanner />
          <View style={styles.tip}>
            <LaoshiMascot compact mood="tip" />
            <Text style={styles.tipText}>
              <Text style={styles.emphasis}>Begin with HSK 1:</Text> Select <Text style={styles.emphasis}>HSK 1</Text> on the shelf above to start building real-world Mandarin with native-speed audio, tone training, and interactive stroke practice.
            </Text>
          </View>
          <CourseTools track="hsk" />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#120f0b" },
  backText: { fontFamily: FONTS.outfitSemiBold, fontSize: 16, color: "#f6efe0" },
  arrow: { fontSize: 22 },
  headerBack: { alignSelf: "flex-start", minWidth: HEADER_TARGET, minHeight: HEADER_TARGET, justifyContent: "center" },
  content: { paddingBottom: SPACING.xxxl },
  footer: { paddingHorizontal: 22, paddingTop: 12, gap: 16 },
  tip: {
    flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, paddingHorizontal: 18,
    maxWidth: 700, width: "100%", alignSelf: "center", borderRadius: 20, borderWidth: 1,
    backgroundColor: "rgba(255,250,240,.05)", borderColor: "rgba(217,181,116,.24)",
  },
  tipText: { flex: 1, fontFamily: FONTS.outfit, color: "#e2d5bd", fontSize: 14, lineHeight: 21 },
  emphasis: { fontFamily: FONTS.outfitBold, color: "#fffaf0" },
  back: { paddingHorizontal: SPACING.xl, paddingVertical: 12 },
  link: { fontFamily: FONTS.outfitSemiBold, color: "#f6efe0" },
});
