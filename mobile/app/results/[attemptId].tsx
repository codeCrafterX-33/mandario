import React, { useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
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
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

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
    <Text style={styles.qText}>{segments.map(part => part.text).join("")}</Text>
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
        eyebrow="EXAM REPORT"
        title={r?.title ?? "Results"}
      />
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
              <Text style={styles.eyebrow}>{r.review.reviewCount ? "Objective score"
                : r.practicePoints != null ? "Listening + reading practice score" : "Overall score"}</Text>
              <Text style={styles.scoreNum}>{r.practicePoints != null
                ? `${r.practicePoints.toFixed(0)} / 200` : `${(r.percentage ?? r.review.percentage).toFixed(0)}%`}</Text>
              {!!r.review.reviewCount ? (
                <Text style={styles.muted}>{r.review.objectiveCount} scored questions · {r.review.reviewCount} writing for self-review. Writing is excluded from the objective score.</Text>
              ) : r.isPassed != null && (
                <Text style={styles.qText}>{r.practicePoints != null
                  ? r.isPassed ? "Practice pass (≥ 120/200)" : "Below practice pass (120/200)"
                  : r.isPassed ? "Passed (≥ 60%)" : "Needs review (< 60%)"}</Text>
              )}
              {r.level != null && <Text style={styles.muted}>This practice result is not an official HSK score.</Text>}
              <Text style={styles.muted}>
                {r.correctCount ?? r.review.correctCount} correct · {r.incorrectCount ?? r.review.incorrectCount} incorrect · {r.review.unansweredCount} unanswered
              </Text>
              {r.retryAvailable !== false && <Pressable
                accessibilityRole="button"
                style={styles.primaryBtn}
                onPress={() => router.push({ pathname: "/profile/review/retry", params: { attemptId } })}
              >
                <Text style={styles.primaryBtnText}>Practice missed questions</Text>
              </Pressable>}
              {!!r.slug && <Pressable accessibilityRole="button" style={styles.primaryBtn}
                onPress={() => router.push({ pathname: "/exam/[slug]/start", params: { slug: r.slug } })}>
                <Text style={styles.primaryBtnText}>Retake exam</Text>
              </Pressable>}
              {r.level != null && <Pressable accessibilityRole="button" style={styles.action}
                onPress={() => router.push({ pathname: "/profile/progress", params: { level: String(r.level) } })}>
                <Text style={styles.qText}>HSK readiness by skill</Text>
              </Pressable>}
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

            {r.review.sections.map((section) => (
              <View style={styles.qCard} key={section.section}>
                <Text style={styles.eyebrow}>{section.section}</Text>
                <Text style={styles.qText}>{section.reviewCount === section.total ? "Self-review"
                  : `${section.correct} / ${section.total - (section.reviewCount ?? 0)} correct · ${section.percentage}${r.practicePoints != null ? " / 100" : "%"}`}</Text>
              </View>
            ))}
            {r.paperAudio && <Pressable accessibilityRole="button" style={styles.qCard} onPress={() => void media(r.paperAudio!, r.title)}>
              <Text style={styles.qText}>Replay listening paper</Text>
            </Pressable>}
            {!!message && <Text accessibilityLiveRegion="polite" style={styles.muted}>{message}</Text>}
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
                  style={[styles.action, label === current && styles.highlight]}
                  onPress={() => { setFilter(label); setLimit(PAGE_SIZE); }}>
                  <Text style={styles.qText}>{label === "Selected" ? `Question ${target?.id}` : label}</Text>
                </Pressable>;
              })}
            </View>
            {!questions.length && <Text style={styles.muted}>No questions match this filter.</Text>}
            {questions.slice(0, limit).map((q) => {
              const p = q.presentation;
              const guide = r.answerReviews?.[q.databaseId];
              const written = p?.responseMode === "TEXT_REVIEW" || q.status === "review";
              const images = new Set([...(p?.exampleImages ?? []), ...(p?.imageUrls ?? []), ...(p?.imageUrl ? [p.imageUrl] : [])]);
              return <View key={q.databaseId} style={[styles.qCard, q.id === target?.id && styles.highlight]}>
                <Text style={styles.eyebrow}>
                  Q{q.id} · {q.section} · {q.status.toUpperCase()}
                </Text>
                <Text style={styles.qText}>{q.question}</Text>
                {!!q.pinyin && <Text style={styles.muted}>{q.pinyin}</Text>}
                {!!q.englishTranslation && <Text style={styles.muted}>{q.englishTranslation}</Text>}
                <Reading segments={p?.body} />
                <Reading segments={p?.statement} />
                {!!q.audioUrl && <Pressable accessibilityRole="button" onPress={() => void media(q.audioUrl!, q.question)}><Text style={styles.qText}>Replay question audio</Text></Pressable>}
                {[...images].map((url) => (
                  <QuestionPicture key={url} url={url} height={180} label={`Question ${q.id} illustration`} />
                ))}
                {written || p?.responseMode ? <>
                  <Text style={styles.qText}>Your answer: {q.selectedAnswer ?? "No answer entered"}</Text>
                  <Text style={styles.qText}>{written ? "Source reference answer" : "Expected order"}: {q.options[q.correctAnswer]}</Text>
                  {written && <Text style={styles.muted}>Compare the meaning, word order and characters. A different response can also be correct.</Text>}
                </> : q.options.map((option, i) => (
                  <View key={i} style={[styles.choice, i === q.correctAnswer && styles.highlight]}>
                    <Text style={styles.eyebrow}>{String.fromCharCode(65 + i)}{i === q.correctAnswer ? " · CORRECT" : ""}{i === q.selectedAnswer ? " · YOUR ANSWER" : ""}</Text>
                    {p?.optionImages?.[i] && <QuestionPicture url={p.optionImages[i]} height={125} label={option} />}
                    <Reading segments={p?.optionRuby?.[i] ?? [{ text: option, pinyin: p?.optionPinyin?.[i] }]} />
                  </View>
                ))}
                {q.status === "review" && (
                  <Pressable accessibilityRole="button" disabled={reviewed.has(q.databaseId)} onPress={() => void markReviewed(q.databaseId)}>
                    <Text style={styles.qText}>{reviewed.has(q.databaseId) ? "Writing reviewed" : "Mark writing reviewed"}</Text>
                  </Pressable>
                )}
                {guide && <>
                  <Text style={styles.eyebrow}>UNDERSTAND THE ANSWER</Text>
                  <Text style={styles.qText}>{guide.guide}</Text>
                  {guide.units.map((unit, i) => <View key={i} style={styles.choice}>
                    <Text style={styles.eyebrow}>{unit.role.toUpperCase()}</Text>
                    <Text style={styles.qText}>{unit.chinese}</Text>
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
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm },
  choice: { borderWidth: 1, borderColor: PAPER_THEME.border, borderRadius: RADII.md, padding: SPACING.md, gap: SPACING.xs },
  highlight: { borderColor: PAPER_THEME.jade[600], backgroundColor: PAPER_THEME.jade[100] },
  action: { minHeight: 44, justifyContent: "center", paddingHorizontal: SPACING.md, borderWidth: 1, borderColor: PAPER_THEME.border, borderRadius: RADII.lg },
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: { padding: SPACING.xl, gap: SPACING.md, paddingBottom: 48 },
  scoreCard: {
    backgroundColor: PAPER_THEME.cardSolid,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
    padding: SPACING.xxl,
    alignItems: "center",
    gap: SPACING.md,
  },
  scoreNum: { fontFamily: FONTS.serif, fontSize: 56, color: PAPER_THEME.ink },
  qCard: {
    backgroundColor: PAPER_THEME.cardSolid,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
    padding: SPACING.lg,
    gap: 6,
  },
  eyebrow: {
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    letterSpacing: 1.2,
    color: PAPER_THEME.vermilion[600],
  },
  qText: { fontFamily: FONTS.outfitSemiBold, fontSize: 15, color: PAPER_THEME.ink },
  muted: { fontFamily: FONTS.outfit, fontSize: 13, color: PAPER_THEME.muted },
  primaryBtn: {
    backgroundColor: PAPER_THEME.vermilion[500],
    borderRadius: RADII.pill,
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  primaryBtnText: { fontFamily: FONTS.outfitSemiBold, fontSize: 14, color: "#fff" },
});
