import React, { useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { QuestionPicture } from "@/features/exam/QuestionPicture";
import { apiFetch } from "@/api/client";
import type { MobileAttemptResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { withLearningAccess } from "@/auth/withLearningAccess";
import { useMandarioAudio } from "@/audio/useMandarioAudio";
import { StudioHeader } from "@/components/StudioHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { FONTS, HEADER_TARGET, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

type Segment = { text: string; pinyin?: string };
type AnswerGuide = {
  guide: string;
  units: Array<{ role: string; chinese: string; pinyin: string; english: string }>;
  machineTranscript?: boolean;
  transcriptPending?: boolean;
};
type QuestionFilter = "All" | "Incorrect" | "Correct" | "Unanswered" | "Self-review" | "Selected";
const PAGE_SIZE = 10;

function Reading({ segments }: { segments?: Segment[] }) {
  if (!segments?.length) return null;
  return <>
    <Text style={styles.chinese}>{segments.map(part => part.text).join("")}</Text>
    {segments.some(part => part.pinyin) && <Text style={styles.muted}>{segments.map(part => part.pinyin ?? part.text).join(" ")}</Text>}
  </>;
}

type ResultPayload = {
  result: {
    id: string;
    title: string;
    slug?: string;
    percentage?: number;
    correctCount?: number;
    incorrectCount?: number;
    practicePoints?: number | null;
    isPassed?: boolean | null;
    retryAvailable?: boolean;
    reviewedQuestionIds?: string[];
    nextPractice?: { href: string; action: string; title: string; detail: string } | null;
    answerReviews?: Record<string, AnswerGuide>;
    level: number | null;
    paperAudio: string | null;
    review: {
      percentage: number;
      correctCount: number;
      incorrectCount: number;
      unansweredCount: number;
      reviewCount: number;
      objectiveCount: number;
      sections: Array<{ section: string; correct: number; total: number; percentage: number; reviewCount?: number }>;
      questions: Array<{
        id: number;
        databaseId: string;
        section: string;
        question: string;
        status: string;
        explanation: string;
        englishTranslation?: string | null;
        pinyin: string | null;
        audioUrl: string | null;
        options: string[];
        selectedAnswer: number | string | null;
        correctAnswer: number;
        presentation?: MobileAttemptResponse["questions"][number]["presentation"];
      }>;
    };
  };
};

export default withLearningAccess(ResultsScreen);

function ResultsScreen() {
  const { attemptId, question } = useLocalSearchParams<{ attemptId: string; question?: string }>();
  const router = useRouter();
  const { getToken, userId } = useMandarioAuth();
  const { play } = useMandarioAudio();
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState<QuestionFilter>();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const scroll = useRef<ScrollView>(null);
  const jumped = useRef<string | undefined>(undefined);
  const client = useQueryClient();
  const resultKey = ["mobile-result", userId, attemptId];

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: resultKey,
    enabled: Boolean(attemptId && userId),
    queryFn: async () => {
      const token = await getToken();
      return apiFetch<ResultPayload>(`/api/mobile/results/${attemptId}`, {
        token,
      });
    },
  });

  const r = data?.result;
  const reviewed = new Set(r?.reviewedQuestionIds);
  const target = r?.review.questions.find(q => q.id === Number(question));
  const current = filter ?? (target ? "Selected" : "All");
  const questions = (r?.review.questions ?? []).filter(q => {
    if (current === "All") return true;
    if (current === "Selected") return q.id === target?.id;
    return q.status === (current === "Self-review" ? "review" : current.toLowerCase());
  });
  const next = r?.nextPractice;
  const checkpoint = r?.title.match(/^Elementary Comprehensive I (Unit \d+) Checkpoint · (.+)$/);
  const retakePrimary = r?.retryAvailable === false;
  const media = async (url: string, text: string) => {
    const token = url.startsWith("/api/exam-media/") ? await getToken() : null;
    play({ url, text, headers: token ? { Authorization: `Bearer ${token}` } : undefined });
  };
  const markReviewed = async (questionId: string) => {
    try {
      const token = await getToken();
      if (!token) throw new Error("Sign in again to save this review.");
      const receipt = await apiFetch<{ saved: boolean }>("/api/mobile/profile/review/retry", { method: "POST", token,
        body: { action: "markWritingReviewed", attemptId, questionId },
      });
      if (receipt?.saved !== true) throw new Error("Couldn’t confirm the review. Try again.");
      setMessage("");
      client.setQueryData<ResultPayload>(resultKey, current => current && ({
        result: { ...current.result, reviewedQuestionIds: [...(current.result.reviewedQuestionIds ?? []), questionId] },
      }));
      void client.invalidateQueries({ queryKey: ["mobile-review-queue", userId] });
      void client.invalidateQueries({ queryKey: ["mobile-exam-history", userId] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Couldn’t save the review.");
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <StudioHeader
        eyebrow={checkpoint ? `UNIT ${checkpoint[1].slice(5)} CHECKPOINT` : "EXAM REPORT"}
        title={checkpoint?.[2] ?? r?.title ?? "Results"}
      />
      <View style={styles.report}>
      <Image source={require("../../assets/learn-study-painting.webp")} accessible={false}
        contentFit="cover" contentPosition={{ left: "12%" }} style={[StyleSheet.absoluteFill, styles.painting]} />
      <ScrollView ref={scroll} contentContainerStyle={styles.content}>
        {!userId ? (
          <Text style={styles.muted}>Sign in to view your exam result.</Text>
        ) : isLoading ? (
          <ScreenSkeleton variant="dashboard" label="Loading exam report" />
        ) : isError || !r ? <Pressable accessibilityRole="button" onPress={() => void refetch()}>
          <Text style={styles.muted}>The exam report couldn’t load. Try again</Text>
        </Pressable> : (
          <>
            <View style={styles.scoreCard}>
              <View style={styles.band}>
                <Text style={styles.scoreNum}>{r.practicePoints != null
                  ? `${r.practicePoints.toFixed(0)} / 200` : `${(r.percentage ?? r.review.percentage).toFixed(0)}%`}</Text>
                <View style={styles.summary}>
                  <Text style={[styles.name, styles.light]}>{r.review.reviewCount ? "Objective score"
                    : r.practicePoints != null ? "Listening + reading practice score" : "Overall score"}</Text>
                  {!!r.review.reviewCount ? (
                    <Text style={styles.caption}>{r.review.objectiveCount} scored questions · {r.review.reviewCount} writing for self-review. Writing is excluded from the objective score.</Text>
                  ) : r.isPassed != null && (
                    <Text style={styles.caption}>{r.practicePoints != null
                      ? r.isPassed ? "Practice pass (≥ 120/200)" : "Below practice pass (120/200)"
                      : r.isPassed ? "Passed (≥ 60%)" : "Needs review (< 60%)"}</Text>
                  )}
                </View>
              </View>
              <View style={styles.row}>
                {Object.entries({
                  Correct: r.correctCount ?? r.review.correctCount,
                  Incorrect: r.incorrectCount ?? r.review.incorrectCount,
                  Unanswered: r.review.unansweredCount,
                }).map(([label, count]) => (
                  <View key={label} accessible style={styles.metric}>
                    <Text style={[styles.name, label === "Correct" && styles.green, label === "Incorrect" && styles.red]}>{count}</Text>
                    <Text style={styles.muted}>{label}</Text>
                  </View>
                ))}
              </View>
              {r.level != null && <Text style={styles.muted}>This practice result is not an official HSK score.</Text>}
              {r.review.sections.map(section => {
                const scored = section.total - (section.reviewCount ?? 0);
                return (
                  <View style={styles.section} key={section.section}>
                    <Text style={[styles.qText, styles.skill]}>{section.section.charAt(0) + section.section.slice(1).toLowerCase()}</Text>
                    {scored > 0 && <View style={styles.track}>
                      <View style={[styles.fill, { width: `${section.percentage}%` }]} />
                    </View>}
                    <Text style={[styles.muted, styles.rate]}>{scored === 0 ? "Self-review"
                      : `${section.correct} / ${scored} · ${section.percentage}${r.practicePoints != null ? " / 100" : "%"}`}</Text>
                  </View>
                );
              })}
              {r.retryAvailable !== false && <Pressable
                accessibilityRole="button"
                style={styles.primaryBtn}
                onPress={() => router.push({ pathname: "/profile/review/retry", params: { attemptId } })}
              >
                <Text style={styles.primaryBtnText}>Practice missed questions</Text>
              </Pressable>}
              <View style={styles.row}>
                {!!r.slug && <Pressable accessibilityRole="button" style={retakePrimary ? [styles.primaryBtn, styles.full] : styles.link}
                  onPress={() => router.push({ pathname: "/exam/[slug]/start", params: { slug: r.slug } })}>
                  <Text style={retakePrimary ? styles.primaryBtnText : styles.linkText}>Retake exam</Text>
                </Pressable>}
                {r.level != null && <Pressable accessibilityRole="button" style={styles.link}
                  onPress={() => router.push({ pathname: "/profile/progress", params: { level: String(r.level) } })}>
                  <Text style={styles.linkText}>HSK readiness by skill</Text>
                </Pressable>}
              </View>
            </View>
            {next && /^\/learn\/[a-zA-Z0-9_/-]+(?:\?[a-zA-Z0-9_=&%-]+)?$/.test(next.href) && (
              <View style={styles.qCard}>
                <Text style={styles.eyebrow}>RECOMMENDED PRACTICE</Text>
                <Text style={styles.qText}>{next.title}</Text>
                <Text style={styles.muted}>{next.detail}</Text>
                <Pressable accessibilityRole="button" style={styles.action} onPress={() => router.push(next.href as never)}>
                  <Text style={styles.qText}>{next.action} →</Text>
                </Pressable>
              </View>
            )}

            {r.paperAudio && <Pressable accessibilityRole="button" style={styles.action} onPress={() => void media(r.paperAudio!, r.title)}>
              <Text style={styles.linkText}>Replay listening paper</Text>
            </Pressable>}
            {!!message && <Text accessibilityLiveRegion="polite" style={styles.muted}>{message}</Text>}
            <Text accessibilityRole="header" style={styles.heading}>Question review</Text>
            <View style={styles.filters} onLayout={e => {
              const link = `${attemptId}:${question}`;
              if (target && current === "Selected" && jumped.current !== link) {
                jumped.current = link;
                scroll.current?.scrollTo({ y: e.nativeEvent.layout.y, animated: false });
              }
            }}>
              {(["All", "Incorrect", "Correct", "Unanswered", "Self-review", "Selected"] as const).map(label => {
                if ((label === "Selected" && !target) || (label === "Self-review" && !r.review.reviewCount)) return null;
                return <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: label === current }}
                  style={[styles.filter, label === current && styles.selected]}
                  onPress={() => { setFilter(label); setLimit(PAGE_SIZE); }}>
                  <Text style={[styles.filterText, label === current && styles.selectedText]}>{label === "Selected" ? `Question ${target?.id}` : label}</Text>
                </Pressable>;
              })}
            </View>
            {!questions.length && <Text style={styles.muted}>No questions match this filter.</Text>}
            {questions.slice(0, limit).map((q) => {
              const p = q.presentation;
              const guide = r.answerReviews?.[q.databaseId];
              const written = p?.responseMode === "TEXT_REVIEW" || q.status === "review";
              const images = new Set([...(p?.exampleImages ?? []), ...(p?.imageUrls ?? []), ...(p?.imageUrl ? [p.imageUrl] : [])]);
              return <View key={q.databaseId} style={styles.qCard}>
                <View style={styles.row}>
                  <Text style={styles.name}>Q{q.id} · {q.section.charAt(0) + q.section.slice(1).toLowerCase()}</Text>
                  <Text style={[styles.status, q.status === "incorrect" && styles.red, q.status === "correct" && styles.green]}>
                    {q.status === "review" ? "Self-review" : q.status.charAt(0).toUpperCase() + q.status.slice(1)}
                  </Text>
                </View>
                {!!q.question && <Text style={q.pinyin ? styles.chinese : styles.body}>{q.question.startsWith(`Question ${q.id}: `)
                  ? q.question.slice(`Question ${q.id}: `.length) : q.question}</Text>}
                {!!q.pinyin && <Text style={[styles.muted, styles.green]}>{q.pinyin}</Text>}
                {!!q.englishTranslation && <Text style={styles.muted}>{q.englishTranslation}</Text>}
                <Reading segments={p?.body} />
                <Reading segments={p?.statement} />
                {!!q.audioUrl && <Pressable style={styles.action} accessibilityRole="button" onPress={() => void media(q.audioUrl!, q.question)}><Text style={styles.linkText}>Replay question audio</Text></Pressable>}
                {[...images].map((url) => (
                  <QuestionPicture key={url} url={url} height={p?.exampleImages?.includes(url) ? 110 : 180} label={`Question ${q.id} illustration`} />
                ))}
                {written || p?.responseMode ? <>
                  <Text style={styles.qText}>Your answer: {q.selectedAnswer ?? "No answer entered"}</Text>
                  <Text style={styles.qText}>{written ? "Source reference answer" : "Expected order"}: {q.options[q.correctAnswer]}</Text>
                  {written && <Text style={styles.muted}>Compare the meaning, word order and characters. A different response can also be correct.</Text>}
                </> : q.options.map((option, i) => (
                  <View key={i} style={[styles.choice, i === q.correctAnswer ? styles.correct : i === q.selectedAnswer && styles.wrong]}>
                    <Text style={styles.status}>{String.fromCharCode(65 + i)}</Text>
                    <View style={styles.option}>
                      {p?.optionImages?.[i] && <QuestionPicture url={p.optionImages[i]} height={125} label={option} />}
                      <Reading segments={p?.optionRuby?.[i] ?? [{ text: option, pinyin: p?.optionPinyin?.[i] }]} />
                      {i === q.correctAnswer && <Text style={styles.linkText}>{i === q.selectedAnswer ? "Your answer · Correct" : "Correct answer"}</Text>}
                      {i === q.selectedAnswer && i !== q.correctAnswer && <Text style={[styles.status, styles.red]}>Your answer</Text>}
                    </View>
                  </View>
                ))}
                {q.status === "review" && (
                  <Pressable accessibilityRole="button" disabled={reviewed.has(q.databaseId)} onPress={() => void markReviewed(q.databaseId)}>
                    <Text style={styles.qText}>{reviewed.has(q.databaseId) ? "Writing reviewed" : "Mark writing reviewed"}</Text>
                  </Pressable>
                )}
                {guide && <>
                  <Text accessibilityRole="header" style={styles.heading}>Explanation</Text>
                  <Text style={styles.body}>{guide.guide}</Text>
                  {guide.units.map((unit, i) => <View key={i} style={styles.unit}>
                    <Text style={styles.linkText}>{unit.role.charAt(0).toUpperCase() + unit.role.slice(1)}</Text>
                    <Text style={styles.chinese}>{unit.chinese}</Text>
                    <Text style={styles.muted}>{unit.pinyin}</Text>
                    <Text style={styles.muted}>English (automatic): {unit.english}</Text>
                  </View>)}
                  <Text style={styles.muted}>Pinyin and English are generated automatically. Check the original Chinese.{guide.machineTranscript ? " This transcript was generated from audio and may contain errors." : ""}</Text>
                  {guide.transcriptPending && <Text style={styles.muted}>A reliable transcript is still being prepared.</Text>}
                </>}
                <Text style={styles.muted}>{q.explanation}</Text>
              </View>;
            })}
            {questions.length > limit && <Pressable accessibilityRole="button" style={styles.action} onPress={() => setLimit(n => n + PAGE_SIZE)}>
              <Text style={styles.qText}>Show more questions · {limit} of {questions.length}</Text>
            </Pressable>}
          </>
        )}
      </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  report: { flex: 1 },
  painting: { opacity: 0.28, pointerEvents: "none" },
  content: { width: "100%", maxWidth: 640, alignSelf: "center", padding: SPACING.lg, gap: SPACING.md, paddingBottom: HEADER_TARGET },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: SPACING.md },
  section: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: SPACING.md, paddingVertical: SPACING.xs },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.xs },
  filter: { minHeight: HEADER_TARGET, flexGrow: 1, paddingHorizontal: SPACING.sm, alignItems: "center", justifyContent: "center", borderRadius: RADII.md, backgroundColor: PAPER_THEME.cardSolid },
  filterText: { fontFamily: FONTS.outfitSemiBold, fontSize: 15, color: PAPER_THEME.ink },
  selected: { backgroundColor: PAPER_THEME.jade[700] },
  selectedText: { color: PAPER_THEME.cardSolid },
  scoreCard: { backgroundColor: PAPER_THEME.cardSolid, borderRadius: RADII.lg, padding: SPACING.lg, overflow: "hidden", gap: SPACING.sm },
  band: { backgroundColor: PAPER_THEME.jade[700], marginHorizontal: -SPACING.lg, marginTop: -SPACING.lg, padding: SPACING.lg, flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: SPACING.lg },
  summary: { flexGrow: 1, flexBasis: 160, gap: SPACING.xs },
  light: { color: PAPER_THEME.cardSolid },
  caption: { fontFamily: FONTS.outfit, fontSize: 15, color: PAPER_THEME.jade[100] },
  metric: { alignItems: "center", flexGrow: 1, paddingVertical: SPACING.sm },
  skill: { minWidth: "30%" },
  rate: { minWidth: "26%", textAlign: "right" },
  track: { flex: 1, backgroundColor: PAPER_THEME.border, height: SPACING.sm, borderRadius: RADII.pill },
  fill: { height: "100%", backgroundColor: PAPER_THEME.jade[600], borderRadius: RADII.pill },
  full: { width: "100%" },
  scoreNum: { fontFamily: FONTS.serif, fontSize: 56, color: PAPER_THEME.cardSolid },
  qCard: { backgroundColor: PAPER_THEME.cardSolid, borderRadius: RADII.md, padding: SPACING.lg, gap: SPACING.sm },
  heading: { fontFamily: FONTS.serif, fontSize: 28, marginTop: SPACING.sm, color: PAPER_THEME.ink },
  name: { fontFamily: FONTS.outfitSemiBold, fontSize: 18, color: PAPER_THEME.ink },
  eyebrow: { fontFamily: FONTS.monoBold, fontSize: 12, color: PAPER_THEME.vermilion[600] },
  qText: { fontFamily: FONTS.outfitSemiBold, fontSize: 16, color: PAPER_THEME.ink, flexShrink: 1 },
  body: { fontFamily: FONTS.outfit, fontSize: 16, lineHeight: 23, color: PAPER_THEME.ink },
  chinese: { fontSize: 20, lineHeight: 30, color: PAPER_THEME.ink },
  muted: { fontFamily: FONTS.outfit, fontSize: 15, lineHeight: 22, color: PAPER_THEME.muted, flexShrink: 1 },
  choice: { flexDirection: "row", gap: SPACING.md, padding: SPACING.md, borderRadius: RADII.sm, backgroundColor: PAPER_THEME.bg },
  option: { flex: 1, gap: SPACING.xs },
  correct: { backgroundColor: PAPER_THEME.jade[50] },
  wrong: { backgroundColor: PAPER_THEME.vermilion[50] },
  green: { color: PAPER_THEME.jade[700] },
  red: { color: PAPER_THEME.vermilion[700] },
  status: { fontFamily: FONTS.outfitSemiBold, fontSize: 15, lineHeight: 26, color: PAPER_THEME.muted },
  unit: { borderTopWidth: 1, borderColor: PAPER_THEME.border, paddingVertical: SPACING.sm, gap: SPACING.xs },
  action: { minHeight: HEADER_TARGET, alignItems: "center", justifyContent: "center", paddingHorizontal: SPACING.md, backgroundColor: PAPER_THEME.jade[50], borderRadius: RADII.md },
  link: { minHeight: HEADER_TARGET, justifyContent: "center" },
  linkText: { fontFamily: FONTS.outfitSemiBold, fontSize: 16, color: PAPER_THEME.jade[700] },
  primaryBtn: { minHeight: HEADER_TARGET, justifyContent: "center", backgroundColor: PAPER_THEME.vermilion[600], borderRadius: RADII.pill, padding: SPACING.md, marginTop: SPACING.sm },
  primaryBtnText: { textAlign: "center", fontFamily: FONTS.outfitSemiBold, fontSize: 16, color: PAPER_THEME.cardSolid },
});
