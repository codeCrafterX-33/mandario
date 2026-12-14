import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { apiFetch, assetUrl } from "@/api/client";
import type { MobileExamDetailResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { beginPlayback, examMode, offerPlayback, paperSource, releasePlayer } from "@/features/exam/timedPaper";

export function useExamEntry(stage: "overview" | "confirmation") {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { getToken, isSignedIn, userId } = useMandarioAuth();
  const focused = useIsFocused();
  const setup = useRef<AbortController | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading, isError, isFetchedAfterMount, refetch } = useQuery({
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

  const exam = data?.exam;
  const isQuiz = exam?.examType?.endsWith("_QUIZ");
  const kind = exam?.slug?.endsWith("-checkpoint") ? "Checkpoint" : isQuiz ? "Quiz" : "Exam";
  const needsBriefing = !!data?.listening || kind === "Exam";

  const handleStart = async () => {
    if (!slug || !focused || setup.current) return;
    // The overview must never prepare a new paper or start its clock.
    if (stage === "overview" && needsBriefing && !data?.activeAttempt) {
      router.push({ pathname: "/exam/[slug]/start", params: { slug } });
      return;
    }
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
        // The confirmation route redirects on its own fresh active-attempt result.
        if (stage === "confirmation") return;
        router.push(`/exam/${slug}/attempt?attemptId=${encodeURIComponent(activeAttempt.attemptId)}` as never);
        return;
      }
      if (data?.activeAttempt) {
        setError("Your previous attempt has ended. Start again for a new attempt.");
        return;
      }
      if (stage === "overview" && (needsBriefing || listening)) {
        router.push({ pathname: "/exam/[slug]/start", params: { slug } });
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
      const destination = `/exam/${res.slug}/attempt?attemptId=${encodeURIComponent(res.attemptId)}` as never;
      if (stage === "confirmation") router.replace(destination);
      else router.push(destination);
    } catch (err) {
      if (signal.aborted) return;
      if (requestedStart) setError("Couldn’t confirm the start. Try again to check for an active attempt.");
      else setError(preparingAudio
        ? "This paper’s recording couldn’t play. Your timer has not started. Try again or choose another paper."
        : err instanceof Error ? err.message : "Could not start exam.");
    } finally {
      releasePlayer(player);
      setup.current = null;
      setStarting(false);
    }
  };

  return { slug, exam, data, isLoading, isFetchedAfterMount, isError, refetch, error, starting, handleStart, kind, isQuiz, isSignedIn };
}
