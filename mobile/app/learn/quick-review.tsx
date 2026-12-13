import { recordPractice } from "@/features/home/practice";
import React, { useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/api/client";
import type { MobileQuickReviewResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { StudioHeader } from "@/components/StudioHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

type ReviewAnswer = { id: string; dueAt: string; selected: string };
type ReviewReceipt = { saved: true; correct: boolean } | { saved: false; reason: "stale" };

export default function QuickReviewScreen() {
  const { getToken, isConfigured, isLoaded, isSignedIn, userId } = useMandarioAuth();
  const router = useRouter();
  const { track: requestedTrack } = useLocalSearchParams<{ track?: string }>();
  const track = typeof requestedTrack === "string" && /^(?:elementary-1|hsk(?:-[1-6])?)$/.test(requestedTrack) ? requestedTrack : null;
  const query = track ? "?track=" + track : "";
  const reviewPath = "/learn/quick-review" + query;
  const queue = useQuery({
    queryKey: ["mobile-quick-review", userId, track],
    enabled: isLoaded !== false && isSignedIn && Boolean(userId),
    gcTime: 0,
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new Error("Sign in again to load reviews.");
      const data = await apiFetch<MobileQuickReviewResponse>("/api/mobile/quick-review" + query, { token });
      if (!Array.isArray(data?.items)) throw new Error("Missing review queue.");
      return data;
    },
  });

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <StudioHeader eyebrow="DAILY DRILL" title="Quick Review" />
      <ScrollView contentContainerStyle={styles.content}>
        {isLoaded === false ? (
          <ScreenSkeleton variant="practice" label="Checking your account" />
        ) : !isSignedIn || !userId ? (
          <View style={styles.card}>
            <Text style={styles.title}>Sign in for personalized reviews</Text>
            <Text style={styles.body}>
              Quick Review pulls your due vocabulary and recent lesson grammar once you are signed in.
            </Text>
            {isConfigured ? (
              <Pressable accessibilityRole="button" style={styles.primaryBtn}
                onPress={() => router.push({ pathname: "/(auth)/sign-in", params: { returnTo: reviewPath } })}>
                <Text style={styles.primaryBtnText}>Sign in</Text>
              </Pressable>
            ) : <Text style={styles.muted}>Account sign-in is unavailable in this preview.</Text>}
          </View>
        ) : queue.data ? (
          <ReviewRound key={userId + ":" + track} initialItems={queue.data.items} lessonTitle={queue.data.lessonTitle}
            onBack={() => router.replace(track ? { pathname: "/(tabs)/learn", params: { track } } : "/(tabs)/learn")} />
        ) : queue.isError ? (
          <Pressable accessibilityRole="button" style={styles.card} onPress={() => void queue.refetch()}>
            <Text style={styles.body}>Couldn’t load your review queue. Try again</Text>
          </Pressable>
        ) : (
          <ScreenSkeleton variant="practice" label="Loading your review queue" />
        )}
      </ScrollView>
    </View>
  );
}

function ReviewRound({ initialItems, lessonTitle, onBack }: {
  initialItems: MobileQuickReviewResponse["items"]; lessonTitle?: string; onBack: () => void;
}) {
  // A background refresh must not replace a question while its answer is pending.
  const [items] = useState(initialItems);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const checking = useRef(false);
  const item = items[index];
  const { getToken, userId } = useMandarioAuth();
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: async (body: ReviewAnswer) => {
      const token = await getToken();
      if (!token) throw new Error("Sign in again to save reviews.");
      const receipt = await apiFetch<ReviewReceipt>("/api/mobile/quick-review", { method: "POST", token, body });
      if (!(receipt?.saved === true && typeof receipt.correct === "boolean") && !(receipt?.saved === false && receipt.reason === "stale")) {
        throw new Error("Missing review receipt.");
      }
      return receipt;
    },
    onSuccess: (receipt, body) => {
      if (receipt.saved) recordPractice(userId, "word:" + body.id);
      for (const key of ["mobile-vocabulary", "mobile-profile", "mobile-bootstrap"]) {
        void client.invalidateQueries({ queryKey: [key] });
      }
    },
  });

  if (!item) {
    return (
      <View style={styles.card} accessibilityLiveRegion="polite">
        <Text style={styles.title}>{items.length ? "Review complete" : "Nothing to review right now"}</Text>
        {items.length > 0 && <Text style={styles.body}>{score} of {items.length} correct.</Text>}
        <Pressable accessibilityRole="button" style={styles.primaryBtn} onPress={onBack}>
          <Text style={styles.primaryBtnText}>Back to learning</Text>
        </Pressable>
      </View>
    );
  }

  const revealed = checked && (!item.dueAt || save.isSuccess);
  const correct = save.data?.saved ? save.data.correct : picked === item.answer;
  function check() {
    if (!item || picked === null || checking.current) return;
    checking.current = true;
    setChecked(true);
    if (item.dueAt) save.mutate({ id: item.id, dueAt: item.dueAt, selected: item.choices[picked] });
    else recordPractice(userId, "review:" + item.id);
  }

  return (
    <View style={styles.card}>
      <Text style={styles.eyebrow}>{item.kind} · {index + 1} / {items.length}</Text>
      {item.kind === "Grammar" && lessonTitle ? <Text style={styles.muted}>{lessonTitle}</Text> : null}
      <Text style={styles.prompt}>{item.prompt}</Text>
      {item.sentence ? <Text style={styles.hanzi}>{item.sentence}</Text> : null}
      {item.choices.map((choice, idx) => {
        const borderColor = revealed && idx === item.answer ? PAPER_THEME.jade[500]
          : idx === picked ? PAPER_THEME.vermilion[500] : PAPER_THEME.border;
        return (
          <Pressable key={idx} accessibilityRole="button" disabled={checked}
            accessibilityState={{ selected: picked === idx }} style={[styles.choice, { borderColor }]}
            onPress={() => setPicked(idx)}>
            <Text style={styles.body}>{choice}</Text>
          </Pressable>
        );
      })}
      {!checked && <Pressable accessibilityRole="button" disabled={picked === null} style={[styles.primaryBtn, picked === null && { opacity: .5 }]} onPress={check}>
        <Text style={styles.primaryBtnText}>Check answer</Text>
      </Pressable>}
      {save.isPending && <Text accessibilityLiveRegion="polite" style={styles.muted}>Saving answer…</Text>}
      {save.isError && <>
        <Text accessibilityLiveRegion="polite" style={styles.body}>Couldn’t confirm your answer. Your choice is still here.</Text>
        <Pressable accessibilityRole="button" style={styles.primaryBtn} onPress={() => save.mutate(save.variables)}>
          <Text style={styles.primaryBtnText}>Retry save</Text>
        </Pressable>
      </>}
      {revealed && <>
        <Text accessibilityLiveRegion="polite" style={styles.muted}>{correct ? "Correct. " : "Review this answer. "}{item.explanation}</Text>
        {save.data && <Text accessibilityLiveRegion="polite" style={styles.muted}>
          {save.data.saved ? "Answer saved." : "This word was already reviewed or rescheduled. No new answer was recorded."}
        </Text>}
        <Pressable accessibilityRole="button" style={styles.primaryBtn} onPress={() => {
          if (correct) setScore(value => value + 1);
          save.reset();
          setPicked(null);
          setChecked(false);
          checking.current = false;
          setIndex(index + 1);
        }}>
          <Text style={styles.primaryBtnText}>{index + 1 < items.length ? "Next question" : "Finish review"}</Text>
        </Pressable>
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: { padding: SPACING.xl, gap: SPACING.lg },
  card: {
    backgroundColor: PAPER_THEME.cardSolid,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
    padding: SPACING.xl,
    gap: 12,
  },
  eyebrow: {
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: PAPER_THEME.vermilion[600],
  },
  title: { fontFamily: FONTS.serif, fontSize: 28, color: PAPER_THEME.ink },
  prompt: { fontFamily: FONTS.outfitSemiBold, fontSize: 16, color: PAPER_THEME.ink },
  hanzi: { fontSize: 32, fontWeight: "600", color: PAPER_THEME.ink },
  body: { fontFamily: FONTS.outfit, fontSize: 14, color: PAPER_THEME.ink },
  muted: { fontFamily: FONTS.outfit, fontSize: 13, color: PAPER_THEME.muted },
  choice: {
    padding: SPACING.md,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    backgroundColor: PAPER_THEME.bg,
  },
  primaryBtn: {
    backgroundColor: PAPER_THEME.jade[500],
    borderRadius: RADII.pill,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryBtnText: { fontFamily: FONTS.outfitSemiBold, fontSize: 14, color: "#fff" },
});
