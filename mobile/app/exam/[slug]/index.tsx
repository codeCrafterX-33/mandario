import React, { useEffect, useRef, useState } from "react";
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import { StatusBar } from "expo-status-bar";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { apiFetch, assetUrl } from "@/api/client";
import type { MobileExamDetailResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { StudioHeader } from "@/components/StudioHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { beginPlayback, examMode, offerPlayback, paperSource, releasePlayer } from "@/features/exam/timedPaper";
import { FONTS, NOVU_THEME, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

export default function ExamDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { getToken, isSignedIn, userId } = useMandarioAuth();
  const focused = useIsFocused();
  const setup = useRef<AbortController | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["mobile-exam-detail", userId, slug],
    enabled: Boolean(slug),
    refetchOnMount: "always",
    queryFn: async () => {
      const token = await getToken();
      return apiFetch<MobileExamDetailResponse>(`/api/mobile/exams/${slug}`, {
        token,
      });
    },
  });

  useEffect(() => {
    if (!focused) return;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") setup.current?.abort();
    });
    return () => {
      subscription.remove();
      setup.current?.abort();
    };
  }, [focused, slug, userId]);

  const handleStart = async () => {
    if (!slug || !focused || setup.current) return;
    if (!isSignedIn) {
      setError("Sign in to start and save your answers.");
      return;
    }
    const controller = new AbortController();
    setup.current = controller;
    const { signal } = controller;
    let player: AudioPlayer | undefined;
    let preparingAudio = false;
    let requestedStart = false;
    setStarting(true);
    setError(null);
    try {
      // Returning from another device or a dropped start response must never
      // restart the track at zero for an existing paper.
      const fresh = await refetch({ throwOnError: true });
      if (signal.aborted || !fresh.data) return;
      const { activeAttempt, listening } = fresh.data;
      if (activeAttempt) {
        router.push(`/exam/${slug}/attempt?attemptId=${encodeURIComponent(activeAttempt.attemptId)}` as never);
        return;
      }
      if (data?.activeAttempt) {
        setError("Your previous attempt has ended. Start again for a new attempt.");
        return;
      }
      const token = await getToken();
      if (signal.aborted) return;
      if (!token) throw new Error("Sign in to start and save your answers.");
      if (listening) {
        preparingAudio = true;
        await setAudioModeAsync(examMode);
        if (signal.aborted) return;
        player = createAudioPlayer(paperSource(listening.audioUrl, token, assetUrl), 250);
        await beginPlayback(player, signal);
        if (signal.aborted) return;
        preparingAudio = false;
      }
      requestedStart = true;
      const res = await apiFetch<{ attemptId: string; slug: string; resumed: boolean }>(
        `/api/mobile/exams/${slug}/start`,
        { method: "POST", token, signal },
      );
      if (signal.aborted) return;
      if (player && listening && res.resumed === false) {
        offerPlayback(res.attemptId, listening.audioUrl, player);
        player = undefined;
      }
      router.push(
        `/exam/${res.slug}/attempt?attemptId=${encodeURIComponent(res.attemptId)}` as never,
      );
    } catch (err) {
      if (requestedStart) setError("Couldn’t confirm the start. Try again to check for an active attempt.");
      else if (!signal.aborted) setError(preparingAudio
        ? "Audio couldn’t play. Your timer has not started. Check your connection and try again."
        : err instanceof Error ? err.message : "Could not start exam.");
    } finally {
      releasePlayer(player);
      setup.current = null;
      setStarting(false);
    }
  };

  const exam = data?.exam;
  const paper = exam?.paper;
  const isQuiz = exam?.examType?.endsWith("_QUIZ");
  const textbookQuiz = isQuiz && !exam?.hskLevel;
  const sections = paper ? [
    paper.listeningCount && `${paper.listeningCount} listening`,
    paper.readingCount && `${paper.readingCount} reading`,
    paper.writingCount && `${paper.writingCount} writing`,
  ].filter(Boolean) : [];

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <StudioHeader
        variant="novu"
        eyebrow={exam?.category?.name ?? "HSK SIMULATION"}
        title={exam?.title ?? "Exam Overview"}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={textbookQuiz ? [styles.hero, styles.quizHero] : styles.hero}>
          <Image
            source={{ uri: assetUrl("/images/mandario/exam-intro-landscape.webp") }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
          {exam && <View style={[styles.heroOverlay, textbookQuiz && styles.quizOverlay]}>
            <Text style={styles.heroLevel}>
              {exam.hskLevel ? `HSK LEVEL ${exam.hskLevel}` : isQuiz ? exam.slug.endsWith("-checkpoint") ? "CHECKPOINT" : "QUIZ" : "MOCK EXAM"}
            </Text>
            <Text style={styles.heroTitle}>{exam.title}</Text>
          </View>}
        </View>

        {isLoading ? (
          <ScreenSkeleton variant="cards" count={1} label="Loading exam details" />
        ) : isError || !exam ? (
          <Pressable accessibilityRole="button" onPress={() => void refetch()}>
            <Text style={styles.error}>The exam details couldn’t load. Try again</Text>
          </Pressable>
        ) : (
          <View style={styles.card}>
            <View style={styles.statRow}>
              <View style={styles.stat}>
                <Text style={styles.statVal}>{exam.duration}m</Text>
                <Text style={styles.statLabel}>Duration</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statVal}>{exam.questionCount}</Text>
                <Text style={styles.statLabel}>Questions</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statVal}>{paper ? sections.length : exam.subjects.length}</Text>
                <Text style={styles.statLabel}>{paper ? "Sections" : "Topics"}</Text>
              </View>
            </View>

            <Text style={styles.body}>
              {exam.price === 0 ? "Free" : "Included"} · {paper
                ? [paper.edition, paper.scope].filter(Boolean).join(" · ")
                : isQuiz ? "Quiz" : "Timed practice"}
            </Text>
            <Text style={styles.body}>{paper ? sections.join(" · ") : exam.subjects.join(" · ")}</Text>
            {data?.listening && (
              <Text style={styles.body}>
                {data.activeAttempt
                  ? "The timer is running. Listening resumes at the current point in the paper."
                  : "Check your volume and headphones. The timer starts when the audio plays and keeps running if you leave."}
              </Text>
            )}
            {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}

            <Pressable
              accessibilityRole="button"
              style={styles.primaryBtn}
              onPress={handleStart}
              disabled={starting}
            >
              <Text style={styles.primaryBtnText}>
                {starting
                  ? isQuiz ? "Preparing quiz…" : "Preparing paper…"
                  : data?.activeAttempt
                    ? "Resume active attempt"
                    : data?.listening ? "Start listening" : isQuiz ? "Begin quiz" : "Begin timed exam"}
              </Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: NOVU_THEME.bg },
  content: { padding: SPACING.xl, gap: SPACING.lg, paddingBottom: 48 },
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
  card: {
    backgroundColor: PAPER_THEME.cardSolid,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: NOVU_THEME.line,
    padding: SPACING.xl,
    gap: SPACING.lg,
  },
  statRow: { flexDirection: "row", justifyContent: "space-between" },
  stat: { alignItems: "center", flex: 1 },
  statVal: { fontFamily: FONTS.archivoBlack, fontSize: 24, color: NOVU_THEME.ink },
  statLabel: { fontFamily: FONTS.mono, fontSize: 11, color: NOVU_THEME.mute },
  body: { fontFamily: FONTS.outfit, fontSize: 14, color: NOVU_THEME.ink },
  error: { fontFamily: FONTS.outfit, fontSize: 13, color: NOVU_THEME.accent },
  primaryBtn: {
    backgroundColor: NOVU_THEME.accent,
    borderRadius: RADII.pill,
    paddingVertical: 15,
    alignItems: "center",
  },
  primaryBtnText: { fontFamily: FONTS.archivoBold, fontSize: 15, color: "#fff" },
});
