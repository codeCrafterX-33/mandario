import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/api/client";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { StudioHeader } from "@/components/StudioHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { QuestionPicture } from "@/features/exam/QuestionPicture";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

type ReviewItem = {
  attemptId: string; examTitle: string; databaseId: string; question: string; explanation: string;
  id?: number; reason?: string; answer?: string; answerImage?: string; body?: string; statement?: string;
  pinyin?: string | null; nextReviewAt?: string | null; reviewed?: boolean;
};

function ReviewCard({ item }: { item: ReviewItem }) {
  const router = useRouter();
  const [revealed, setRevealed] = useState(false);
  return (
    <View style={styles.card}>
      <Text style={styles.eyebrow}>{[item.examTitle, item.id && `Q${item.id}`, item.reason].filter(Boolean).join(" · ")}</Text>
      <Text style={styles.body}>{item.question}</Text>
      {!!item.pinyin && <Text style={styles.muted}>{item.pinyin}</Text>}
      {!!item.body && <Text style={styles.body}>{item.body}</Text>}
      {!!item.statement && <Text style={styles.body}>{item.statement}</Text>}
      {item.nextReviewAt ? <Text style={styles.muted}>Next retry · {item.nextReviewAt.slice(0, 10)}</Text>
        : item.reviewed && <Text style={styles.muted}>Reviewed</Text>}
      <Pressable style={styles.link} accessibilityRole="button" accessibilityState={{ expanded: revealed }} onPress={() => setRevealed(!revealed)}>
        <Text style={styles.eyebrow}>{revealed ? "Hide answer" : "Show answer and explanation"}</Text>
      </Pressable>
      {revealed && <>
        {!!item.answer && <Text style={styles.body}>Correct answer: {item.answer}</Text>}
        {!!item.answerImage && <QuestionPicture url={item.answerImage} label={item.answer ?? "Correct answer"} />}
        <Text style={styles.muted}>{item.explanation}</Text>
      </>}
      <Pressable style={styles.link} accessibilityRole="button" onPress={() => router.push({
        pathname: "/results/[attemptId]", params: { attemptId: item.attemptId, ...(item.id ? { question: String(item.id) } : {}) },
      })}>
        <Text style={styles.eyebrow}>Open full result →</Text>
      </Pressable>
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
      <StudioHeader eyebrow="EXAM MISTAKES" title="Review Queue" />
      <ScrollView contentContainerStyle={styles.content}>
        {isSignedIn && <Pressable style={styles.card} accessibilityRole="button" onPress={() => router.push("/profile/review/retry")}>
          <Text style={styles.title}>Retry missed questions</Text>
        </Pressable>}
        {!isSignedIn ? (
          <View style={styles.card}>
            <Text style={styles.body}>
              Sign in to review missed exam questions and retry them.
            </Text>
          </View>
        ) : isLoading ? (
          <ScreenSkeleton variant="cards" label="Loading review queue" />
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
        {page > 1 && <Pressable accessibilityRole="button" onPress={() => setPage(page - 1)}><Text style={styles.body}>Previous page</Text></Pressable>}
        {data?.hasNext && <Pressable accessibilityRole="button" onPress={() => setPage(page + 1)}><Text style={styles.body}>Next page</Text></Pressable>}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: 44, justifyContent: "center" },
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: { padding: SPACING.xl, gap: SPACING.md, paddingBottom: 48 },
  card: {
    backgroundColor: PAPER_THEME.cardSolid,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
    padding: SPACING.lg,
    gap: 6,
  },
  eyebrow: { fontFamily: FONTS.monoBold, fontSize: 10, color: PAPER_THEME.vermilion[600] },
  title: { fontFamily: FONTS.serif, fontSize: 24, color: PAPER_THEME.ink },
  body: { fontFamily: FONTS.outfit, fontSize: 14, color: PAPER_THEME.ink },
  muted: { fontFamily: FONTS.outfit, fontSize: 13, color: PAPER_THEME.muted },
});
