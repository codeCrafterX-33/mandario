import React, { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { ArrowRight, Clock, Layers } from "lucide-react-native";
import { withLearningAccess } from "@/auth/withLearningAccess";
import { LaoshiMessage } from "@/components/LaoshiMessage";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { StudioHeader } from "@/components/StudioHeader";
import { usePreviousPage } from "@/components/usePreviousPage";
import { ExamPainting, GlowingExamCard, useExamEntryTopSpace } from "@/features/exam/GlowingExamCard";
import { examDuration, formatPaperTime, paperTiming } from "@/features/exam/paperTime";
import { useExamEntry } from "@/features/exam/useExamEntry";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

export default withLearningAccess(ExamStartScreen);

function ExamStartScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const paddingTop = useExamEntryTopSpace();
  const paddingHorizontal = Math.max(SPACING.md, insets.left ?? 0, insets.right ?? 0);
  const previous = usePreviousPage("Exam instructions");
  const [open, setOpen] = useState(false);
  const { slug, data, exam, isLoading, isError, isFetchedAfterMount, refetch, starting, error, handleStart } =
    useExamEntry("confirmation");
  // A deep link can arrive over a different paper or an unmatched route.
  // Only pop the stack when it leads to this paper's overview or report.
  const fromReport = previous.routeName === "results/[attemptId]" && previous.label === exam?.title;
  const fromPaper = previous.routeName === "exam/[slug]/index" && previous.routeSlug === slug;
  const cancel = () => {
    if ((fromPaper || fromReport) && router.canGoBack()) router.back();
    else router.replace({ pathname: "/exam/[slug]", params: { slug } });
  };
  if (data?.activeAttempt && isFetchedAfterMount && !isError && !starting) {
    return <Redirect href={{ pathname: "/exam/[slug]/attempt", params: { slug, attemptId: data.activeAttempt.attemptId } }} />;
  }

  const retake = data?.hasPreviousAttempt ?? fromReport;
  const paper = exam?.paper;
  const timing = data && paperTiming(data);
  const sections: Array<[string, number, number?]> = timing ? [
    ["Listening", timing.listeningSeconds, paper?.listeningCount],
    ["Check listening answers", timing.transferSeconds],
    ["Reading", timing.readingSeconds, paper?.readingCount],
    ["Writing", timing.writingSeconds ?? 0, paper?.writingCount],
  ] : [];
  const rows = sections.filter(([, seconds]) => seconds > 0);
  const description = rows.map(([label, seconds, count]) => count
    ? `${count} ${label.toLowerCase()} questions in ${formatPaperTime(seconds)}`
    : `${formatPaperTime(seconds)} to ${label.toLowerCase()}`).join(", then ");
  const close = () => { if (!starting) setOpen(false); };

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      <ExamPainting />
      <StudioHeader transparent title="Exam instructions"
        backTarget={fromPaper || fromReport ? undefined : { routeName: "", label: "Exam Overview", goBack: cancel }} />
      <ScrollView contentContainerStyle={[s.examInstructionsContent, { paddingTop, paddingHorizontal }]}>
        {isLoading ? (
          <ScreenSkeleton variant="cards" count={1} label="Loading exam details" />
        ) : !data || !exam || (isError && !open) ? (
          <Pressable accessibilityRole="button" onPress={() => void refetch()} style={s.panel}>
            <Text style={s.error}>The exam details couldn’t load. Try again</Text>
          </Pressable>
        ) : (
          <GlowingExamCard testID="exam-start-confirmation">
            <View style={s.heading}>
              <Text style={s.kicker}>{retake ? "Ready to retake" : "Ready to begin"}</Text>
              <Text accessibilityRole="header" style={s.title}>{exam.title}</Text>
            </View>
            <View style={s.row}>
              <View style={s.metric}>
                <Clock size={16} color={muted} />
                <Text style={s.body}>{examDuration(data)}</Text>
              </View>
              <View style={s.metric}>
                <Layers size={16} color={muted} />
                <Text style={s.body}>{exam.questionCount} questions</Text>
              </View>
            </View>
            {paper && <View style={s.breakdown}>
              <Text style={s.scope}>{[paper.edition, paper.scope].filter(Boolean).join(" · ")}</Text>
              <Text style={s.body}>{description ? description + "." : [
                paper.listeningCount && `${paper.listeningCount} listening`,
                paper.readingCount && `${paper.readingCount} reading`,
                paper.writingCount && `${paper.writingCount} writing`,
              ].filter(Boolean).join(" · ")}</Text>
              <Text style={s.body}>Completed sections lock. This practice result is not an official HSK score.</Text>
            </View>}
            <View testID="exam-start-logan">
              <LaoshiMessage mood="tip" message={data.listening
                ? "Use headphones. The timer starts when the audio begins and keeps running if you leave. You can return while there’s time left."
                : "The timer keeps running if you leave. You can return while there’s time left."} />
            </View>
            <View style={s.row}>
              <Pressable testID="exam-open-briefing" accessibilityRole="button" onPress={() => setOpen(true)}
                style={({ pressed }) => [s.primary, pressed && s.pressed]}>
                <Text style={s.primaryText}>{retake ? "Begin Retake" : "Begin Exam"}</Text>
                <ArrowRight size={18} color={PAPER_THEME.cardSolid} />
              </Pressable>
              <Pressable accessibilityRole="button" onPress={cancel} style={({ pressed }) => [s.secondary, pressed && s.dim]}>
                <Text style={s.scope}>Cancel</Text>
              </Pressable>
            </View>
            <Modal visible={open} transparent onRequestClose={close}>
              <View style={[s.overlay, { paddingHorizontal, paddingTop: Math.max(SPACING.lg, insets.top),
                paddingBottom: Math.max(SPACING.lg, insets.bottom ?? 0) }]} accessibilityViewIsModal>
                <ScrollView style={s.dialog} contentContainerStyle={s.panel}>
                  <Text style={[s.kicker, s.error]}>Before you begin</Text>
                  <Text accessibilityRole="header" style={[s.title, s.ink]}>{exam.title}</Text>
                  {rows.length ? rows.map(([label, seconds]) => (
                    <View key={label} style={[s.row, s.rule]}>
                      <Text style={[s.body, s.ink]}>{label}</Text>
                      <Text style={[s.scope, s.ink]}>{formatPaperTime(seconds)}</Text>
                    </View>
                  )) : <Text style={[s.body, s.ink]}>{examDuration(data)}</Text>}
                  <Text style={[s.body, s.ink]}>Your answers are saved as you work.</Text>
                  {error && <Text accessibilityRole="alert" style={[s.body, s.error]}>{error}</Text>}
                  <View style={[s.row, s.end]}>
                    <Pressable accessibilityRole="button" onPress={close} disabled={starting}
                      style={({ pressed }) => [s.secondary, (starting || pressed) && s.dim]}>
                      <Text style={[s.scope, s.ink]}>Not yet</Text>
                    </Pressable>
                    <Pressable testID="exam-confirm-start" accessibilityRole="button" onPress={handleStart} disabled={starting}
                      accessibilityState={{ busy: starting, disabled: starting }}
                      style={({ pressed }) => [s.primary, pressed && s.pressed, starting && s.dim]}>
                      <Text style={s.primaryText}>{starting ? "Starting…" : data.listening ? "Start listening" : "Start exam"}</Text>
                    </Pressable>
                  </View>
                </ScrollView>
              </View>
            </Modal>
          </GlowingExamCard>
        )}
      </ScrollView>
    </View>
  );
}

const muted = "#c8c9d0";
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  examInstructionsContent: { paddingBottom: 48, width: "100%", maxWidth: 680, alignSelf: "center" },
  heading: { gap: SPACING.sm },
  kicker: { fontFamily: FONTS.outfitBold, fontSize: 12, letterSpacing: 1.4, color: "#fbcfe8", textTransform: "uppercase" },
  title: { fontFamily: FONTS.archivoBold, fontSize: 25, color: PAPER_THEME.cardSolid },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: SPACING.md, rowGap: SPACING.sm },
  metric: { flexDirection: "row", maxWidth: "100%", alignItems: "center", gap: SPACING.sm },
  body: { flexShrink: 1, fontFamily: FONTS.outfit, fontSize: 14, lineHeight: 21, color: muted },
  scope: { flexShrink: 1, fontFamily: FONTS.outfitBold, fontSize: 15, color: PAPER_THEME.cardSolid },
  breakdown: { gap: SPACING.sm, padding: SPACING.lg, borderRadius: RADII.md,
    borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", backgroundColor: "rgba(255,255,255,0.05)" },
  secondary: { minHeight: 48, minWidth: 48, maxWidth: "100%", justifyContent: "center", paddingHorizontal: SPACING.sm },
  primary: { flexGrow: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: SPACING.sm, minHeight: 48, maxWidth: "100%",
    paddingHorizontal: SPACING.xl, paddingVertical: SPACING.md, borderRadius: RADII.pill, backgroundColor: PAPER_THEME.vermilion[600] },
  primaryText: { flexShrink: 1, textAlign: "center", fontFamily: FONTS.outfitBold, fontSize: 16, color: PAPER_THEME.cardSolid },
  pressed: { backgroundColor: PAPER_THEME.vermilion[700] },
  dim: { opacity: 0.65 },
  overlay: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.6)" },
  dialog: { width: "100%", maxWidth: 512, maxHeight: "90%", flexGrow: 0, borderRadius: RADII.xl, backgroundColor: PAPER_THEME.cardSolid },
  panel: { gap: SPACING.lg, padding: SPACING.xl, borderRadius: RADII.md, backgroundColor: PAPER_THEME.cardSolid },
  rule: { justifyContent: "space-between", paddingTop: SPACING.md, borderTopWidth: 1, borderColor: PAPER_THEME.border },
  end: { justifyContent: "flex-end" },
  ink: { color: PAPER_THEME.ink },
  error: { color: PAPER_THEME.vermilion[700] },
});
