import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/api/client";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { StudioHeader } from "@/components/StudioHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { QuestionPicture } from "@/features/exam/QuestionPicture";
import { FONTS, HEADER_TARGET, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

type ReviewItem = {
  attemptId: string; examTitle: string; databaseId: string; question: string; explanation: string;
  id?: number; reason?: string; answer?: string; answerImage?: string; body?: string; statement?: string;
  pinyin?: string | null; nextReviewAt?: string | null; reviewed?: boolean;
};

function ReviewCard({ item }: { item: ReviewItem }) {
  const router = useRouter();
  const [revealed, setRevealed] = useState(false);
  const prefix = `Question ${item.id}:`;
  const prompt = item.id && item.question.startsWith(prefix)
    ? item.question.slice(prefix.length).trim() || item.question
    : item.question;
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.source}>{item.examTitle}{item.id ? ` · Q${item.id}` : ""}</Text>
        {!!item.reason && <Text style={styles.reason}>{item.reason}</Text>}
      </View>
      <Text style={item.body || item.statement ? styles.body : styles.prompt}>
        {prompt.replace(/^[a-z]/, letter => letter.toUpperCase())}
      </Text>
      {!!item.pinyin && <Text style={styles.muted}>{item.pinyin}</Text>}
      {!!item.body && <Text selectable style={styles.chinese}>{item.body}</Text>}
      {!!item.statement && <Text selectable style={styles.chinese}>{item.statement}</Text>}
      {item.nextReviewAt ? <Text style={styles.muted}>Next retry · {item.nextReviewAt.slice(0, 10)}</Text>
        : item.reviewed && <Text style={styles.muted}>Reviewed</Text>}
      <View style={[styles.row, styles.actions]}>
        <Pressable style={styles.link} accessibilityRole="button" accessibilityState={{ expanded: revealed }}
          accessibilityHint="Shows or hides the correct answer and explanation" onPress={() => setRevealed(!revealed)}>
          <Text style={styles.action}>{revealed ? "Hide answer" : "Show answer"}</Text>
        </Pressable>
        <Pressable style={styles.link} accessibilityRole="link" onPress={() => router.push({
          pathname: "/results/[attemptId]", params: { attemptId: item.attemptId, ...(item.id ? { question: String(item.id) } : {}) },
        })}>
          <Text style={styles.secondary}>Open full result</Text>
        </Pressable>
      </View>
      {revealed && <View style={styles.answer} accessibilityLiveRegion="polite">
        {!!item.answer && <Text selectable style={styles.action}>Correct answer: {item.answer}</Text>}
        {!!item.answerImage && <QuestionPicture url={item.answerImage} label={item.answer ?? "Correct answer"} />}
        {!!item.explanation && <Text selectable style={styles.body}>{item.explanation}</Text>}
      </View>}
    </View>
  );
}

export default function ReviewQueueScreen() {
  const router = useRouter();
  const { getToken, isSignedIn, userId } = useMandarioAuth();
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["mobile-review-queue", userId, page],
    enabled: isSignedIn,
    queryFn: async () => {
      const token = await getToken();
      return apiFetch<{
        items: ReviewItem[];
        hasNext: boolean;
      }>(`/api/mobile/profile/review?page=${page}`, { token });
    },
  });
  const missed = data?.items ?? [];

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <Image source={require("../../assets/learn-study-painting.webp")} accessible={false}
        contentFit="cover" contentPosition={{ left: "12%" }} style={[StyleSheet.absoluteFill, styles.painting]} />
      <StudioHeader transparent title="Review Queue" />
      <ScrollView key={page} contentContainerStyle={styles.content}>
        {isSignedIn && missed.length > 0 && <Pressable style={({ pressed }) => [styles.retry, pressed && styles.pressed]} accessibilityRole="button" onPress={() => router.push("/profile/review/retry")}>
          <Text style={styles.retryLabel}>Retry missed questions</Text>
        </Pressable>}
        {!isSignedIn ? (
          <View style={styles.card}>
            <Text style={styles.body}>
              Sign in to review missed exam questions and retry them.
            </Text>
          </View>
        ) : isLoading ? (
          <ScreenSkeleton variant="review" label="Loading review queue" />
        ) : isError ? (
          <Pressable accessibilityRole="button" onPress={() => void refetch()}><Text style={styles.body}>Couldn’t load your review queue. Try again</Text></Pressable>
        ) : missed.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.title}>No questions to review</Text>
            <Text style={styles.body}>
              Incorrect answers and flagged questions from completed exams appear here.
            </Text>
          </View>
        ) : (
          missed.map(item => <ReviewCard key={`${item.attemptId}-${item.databaseId}`} item={item} />)
        )}
        {page > 1 && <Pressable style={styles.link} accessibilityRole="button" onPress={() => setPage(page - 1)}><Text style={styles.body}>Previous page</Text></Pressable>}
        {data?.hasNext && <Pressable style={styles.link} accessibilityRole="button" onPress={() => setPage(page + 1)}><Text style={styles.body}>Next page</Text></Pressable>}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  painting: { opacity: 0.28, pointerEvents: "none" },
  content: { width: "100%", maxWidth: 640, alignSelf: "center", padding: SPACING.lg, gap: SPACING.md, paddingBottom: HEADER_TARGET },
  retry: { backgroundColor: PAPER_THEME.vermilion[600], borderRadius: RADII.pill, padding: SPACING.lg, minHeight: HEADER_TARGET },
  retryLabel: { color: PAPER_THEME.cardSolid, fontFamily: FONTS.outfitSemiBold, fontSize: 16, textAlign: "center" },
  pressed: { opacity: 0.78 },
  card: { padding: SPACING.lg, paddingBottom: SPACING.md, gap: SPACING.sm, borderRadius: RADII.md, backgroundColor: PAPER_THEME.cardSolid },
  row: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", columnGap: SPACING.sm },
  source: { color: PAPER_THEME.muted, fontFamily: FONTS.outfitMedium, fontSize: 14 },
  reason: { color: PAPER_THEME.vermilion[600], fontFamily: FONTS.outfitSemiBold, fontSize: 14 },
  title: { fontFamily: FONTS.serif, fontSize: 28, color: PAPER_THEME.ink },
  body: { fontFamily: FONTS.outfit, fontSize: 16, lineHeight: 23, color: PAPER_THEME.ink },
  prompt: { fontFamily: FONTS.outfitMedium, fontSize: 18, lineHeight: 26, color: PAPER_THEME.ink },
  chinese: { fontSize: 21, lineHeight: 32, color: PAPER_THEME.ink },
  muted: { fontFamily: FONTS.outfit, fontSize: 15, lineHeight: 22, color: PAPER_THEME.muted },
  actions: { borderTopWidth: 1, borderColor: PAPER_THEME.border, marginTop: SPACING.xs, marginBottom: -SPACING.sm },
  link: { minHeight: HEADER_TARGET, justifyContent: "center" },
  action: { color: PAPER_THEME.jade[700], fontFamily: FONTS.outfitSemiBold, fontSize: 16 },
  secondary: { color: PAPER_THEME.muted, fontFamily: FONTS.outfitMedium, fontSize: 15 },
  answer: { gap: SPACING.sm, paddingBottom: SPACING.sm },
});
