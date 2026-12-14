import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { Image } from "expo-image";
import { StudioHeader } from "@/components/StudioHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { ArrowRight, Clock, Layers, ShieldCheck } from "lucide-react-native";
import { examLandscape, ExamPainting, GlowingExamCard, useExamEntryTopSpace } from "@/features/exam/GlowingExamCard";
import { useExamEntry } from "@/features/exam/useExamEntry";
import { examDuration } from "@/features/exam/paperTime";
import { FONTS, NOVU_THEME, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

export default function ExamDetailScreen() {
  const { exam, data, isLoading, isError, refetch, error, starting, handleStart, kind, isQuiz, isSignedIn } = useExamEntry("overview");
  const paddingTop = useExamEntryTopSpace();
  const paper = exam?.paper;
  const textbookQuiz = isQuiz && !exam?.hskLevel;
  const sections = paper ? [
    paper.listeningCount && `${paper.listeningCount} listening`,
    paper.readingCount && `${paper.readingCount} reading`,
    paper.writingCount && `${paper.writingCount} writing`,
  ].filter(Boolean) : [];

  const action = starting ? (isQuiz ? "Preparing quiz…" : "Preparing paper…")
    : (data?.activeAttempt ? "Resume " : "Start ") + kind;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ExamPainting />
      <StudioHeader
        transparent
        eyebrow={exam?.category?.name ?? "HSK SIMULATION"}
        title={exam?.title ?? "Exam Overview"}
      />
      <ScrollView contentContainerStyle={[styles.examOverviewContent, { paddingTop }]}>
        <View style={textbookQuiz ? [styles.hero, styles.quizHero] : styles.hero}>
          <Image
            source={examLandscape}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
          {exam && <View style={[styles.heroOverlay, textbookQuiz && styles.quizOverlay]}>
            <Text style={styles.heroLevel}>
              {exam.hskLevel ? `HSK LEVEL ${exam.hskLevel}` : isQuiz ? kind.toUpperCase() : "MOCK EXAM"}
            </Text>
            <Text style={styles.heroTitle}>{exam.title}</Text>
          </View>}
        </View>

        {isLoading ? (
          <ScreenSkeleton variant="cards" count={1} label="Loading exam details" />
        ) : isError || !data || !exam ? (
          <Pressable accessibilityRole="button" onPress={() => void refetch()} style={styles.retry}>
            <Text style={styles.retryText}>The exam details couldn’t load. Try again</Text>
          </Pressable>
        ) : (
          <GlowingExamCard>
            <View style={styles.badges}>
              {!!exam.hskLevel && <Text style={styles.badge}>HSK {exam.hskLevel}</Text>}
              <Text style={[styles.badge, styles.access]}>{exam.price === 0 ? "Free" : isSignedIn ? "Included" : "Sign-in required"}</Text>
              {exam.allowPinyinToggle && <Text style={[styles.badge, styles.pinyin]}>Pinyin Toggle Enabled</Text>}
            </View>
            <View style={styles.metrics}>
              <View style={styles.metric}>
                <Clock size={16} color={metricColor} />
                <Text style={styles.body}>{examDuration(data)}</Text>
              </View>
              <View style={styles.metric}>
                <Layers size={16} color={metricColor} />
                <Text style={styles.body}>{exam.questionCount} questions</Text>
              </View>
              <View style={styles.metric}>
                <ShieldCheck size={16} color={metricColor} />
                <Text style={styles.body}>{paper ? [
                  paper.listeningCount && "Listening", paper.readingCount && "Reading", paper.writingCount && "Writing",
                ].filter(Boolean).join(" · ") : exam.subjects.join(" · ")}</Text>
              </View>
            </View>
            {paper && <Text style={styles.body}>{[paper.edition, paper.scope].filter(Boolean).join(" · ")}{"\n"}{sections.join(" · ")}</Text>}
            <View style={styles.actions}>
              {data.listening && data.activeAttempt && (
                <Text style={styles.notice}>The timer is running. Listening resumes at the current point in the paper.</Text>
              )}
              {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
              <Pressable
                accessibilityRole="button"
                testID="exam-overview-action"
                accessibilityLabel={action}
                accessibilityState={{ disabled: starting, busy: starting }}
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed, starting && styles.busy]}
                onPress={handleStart}
                disabled={starting}
              >
                <Text style={styles.primaryBtnText}>{action}</Text>
                {!starting && <ArrowRight size={18} color={PAPER_THEME.cardSolid} />}
              </Pressable>
            </View>
          </GlowingExamCard>
        )}
      </ScrollView>
    </View>
  );
}

const metricColor = "#b7b8c1";
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  examOverviewContent: { paddingHorizontal: SPACING.xl, gap: SPACING.lg, paddingBottom: 48 },
  hero: {
    height: 170,
    borderRadius: RADII.xl,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: NOVU_THEME.line,
  },
  quizHero: { height: "auto", minHeight: 170 },
  quizOverlay: { flex: 0, flexGrow: 1, flexBasis: "auto" },
  heroOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    padding: SPACING.xl,
    backgroundColor: "rgba(11,11,11,0.4)",
    gap: 4,
  },
  heroLevel: {
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    letterSpacing: 1.6,
    color: "#e9e6e1",
  },
  heroTitle: { fontFamily: FONTS.archivoBold, fontSize: 24, color: "#fff" },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm },
  badge: {
    maxWidth: "100%", paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs, borderRadius: RADII.pill,
    overflow: "hidden", fontFamily: FONTS.outfitBold, fontSize: 12, color: PAPER_THEME.cardSolid, backgroundColor: "rgba(255,255,255,0.1)",
  },
  access: { color: "#a7f3d0", backgroundColor: "rgba(52,211,153,0.15)" },
  pinyin: { color: "#fbcfe8", backgroundColor: "rgba(244,114,182,0.15)" },
  metrics: { flexDirection: "row", flexWrap: "wrap", columnGap: SPACING.xl, rowGap: SPACING.md },
  metric: { flexDirection: "row", maxWidth: "100%", alignItems: "center", gap: SPACING.sm },
  body: { flexShrink: 1, fontFamily: FONTS.outfit, fontSize: 14, color: metricColor },
  actions: { borderTopWidth: 1, borderColor: "rgba(255,255,255,0.14)", paddingTop: SPACING.lg, gap: SPACING.lg },
  notice: { color: PAPER_THEME.bg, fontFamily: FONTS.outfit, fontSize: 14 },
  error: { fontFamily: FONTS.outfitMedium, fontSize: 14, color: PAPER_THEME.vermilion[200] },
  retry: { padding: SPACING.lg, backgroundColor: PAPER_THEME.cardSolid, borderRadius: RADII.md },
  retryText: { color: PAPER_THEME.vermilion[700], fontFamily: FONTS.outfitMedium, fontSize: 14 },
  primaryBtn: {
    alignSelf: "stretch", justifyContent: "center", flexDirection: "row", gap: SPACING.sm, maxWidth: "100%", minHeight: 48,
    backgroundColor: PAPER_THEME.vermilion[500], borderRadius: RADII.pill,
    paddingHorizontal: SPACING.xxl, paddingVertical: SPACING.md, alignItems: "center",
  },
  pressed: { backgroundColor: PAPER_THEME.vermilion[600] },
  busy: { opacity: 0.8 },
  primaryBtnText: { flexShrink: 1, fontFamily: FONTS.outfitBold, fontSize: 16, color: PAPER_THEME.cardSolid },
});
