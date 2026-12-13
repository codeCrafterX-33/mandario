import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { QuestionPicture } from "@/features/exam/QuestionPicture";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/api/client";
import type { MobileAttemptResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { withLearningAccess } from "@/auth/withLearningAccess";
import { useMandarioAudio } from "@/audio/useMandarioAudio";
import { StudioHeader } from "@/components/StudioHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

type Question = MobileAttemptResponse["questions"][number] & {
  attemptId: string;
  databaseId: string;
  examTitle: string;
  paperAudio: string | null;
  dueAt: string | null;
};
type Feedback = { correct: boolean; explanation?: string | null; correctAnswer?: string | null };

function RetryPractice() {
  const { attemptId } = useLocalSearchParams<{ attemptId?: string }>();
  const { userId, getToken } = useMandarioAuth();
  const queue = useQuery({
    queryKey: ["mobile-review-retry", userId, attemptId],
    enabled: Boolean(userId),
    refetchOnMount: "always", refetchOnReconnect: false, refetchOnWindowFocus: false,
    queryFn: async () => apiFetch<{ questions: Question[] }>(
      `/api/mobile/profile/review/retry${attemptId ? `?attemptId=${encodeURIComponent(attemptId)}` : ""}`,
      { token: await getToken() },
    ),
  });
  return (
    <View style={styles.root}>
      <StudioHeader eyebrow="EXAM PRACTICE" title="Retry Questions" />
      <ScrollView contentContainerStyle={styles.content}>
        {!userId ? <Text style={styles.body}>Sign in to retry questions.</Text>
          : queue.isError ? <Pressable accessibilityRole="button" style={styles.option} onPress={() => void queue.refetch()}>
            <Text style={styles.body}>Couldn’t load practice questions. Try again</Text>
          </Pressable>
          : !queue.isFetchedAfterMount || !queue.data ? <ScreenSkeleton variant="practice" label="Loading practice questions" />
          : <RetryRound key={`${userId}:${attemptId ?? "all"}`} items={queue.data.questions} scoped={!!attemptId} />}
      </ScrollView>
    </View>
  );
}

function RetryRound({ items, scoped }: { items: Question[]; scoped: boolean }) {
  // Hold the questions still while the cache is updated or invalidated.
  const [round] = useState(items);
  const [index, setIndex] = useState(0);
  const [solved, setSolved] = useState(0);
  const question = round[index];
  if (!question) return <RetrySummary count={round.length} solved={solved} scoped={scoped} />;
  return <>
    <Text style={styles.label}>{index + 1} of {round.length} · Q{question.id}</Text>
    <RetryQuestion key={`${question.attemptId}:${question.databaseId}`} question={question} last={index + 1 === round.length} next={correct => {
      setSolved(solved + Number(correct));
      setIndex(index + 1);
    }} />
  </>;
}

function RetrySummary({ count, solved, scoped }: { count: number; solved: number; scoped: boolean }) {
  const router = useRouter();
  return <View style={styles.card}>
    <Text style={styles.title}>{count ? "Retry complete" : "You’re caught up"}</Text>
    <Text style={styles.body}>{count ? `${solved} of ${count} cleared.` : scoped ? "No questions are due from this exam." : "No more questions are due for review."}</Text>
    {solved < count && <Text style={styles.body}>Missed questions will be ready again in three days.</Text>}
    {scoped && <Pressable style={styles.option} accessibilityRole="button" onPress={() => router.replace("/profile/review/retry")}>
      <Text style={styles.label}>Practise across all exams</Text>
    </Pressable>}
    <Pressable style={styles.option} accessibilityRole="button" onPress={() => router.replace("/profile/review")}>
      <Text style={styles.label}>Back to review queue</Text>
    </Pressable>
  </View>;
}

function RetryQuestion({ question, next, last }: { question: Question; next: (correct: boolean) => void; last: boolean }) {
  const { play, stop, isPlaying } = useMandarioAudio();
  const { getToken, userId } = useMandarioAuth();
  const client = useQueryClient();
  const [answer, setAnswer] = useState<number | string>();
  const [feedback, setFeedback] = useState<Feedback>();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const presentation = question.presentation;
  const pictures = [...new Set([
    ...(presentation?.exampleImages ?? []),
    ...(presentation?.imageUrl ? [presentation.imageUrl] : []),
    ...(presentation?.imageUrls ?? []),
  ])];
  const audio = question.audioUrl || (question.section === "LISTENING" ? question.paperAudio : null);
  const playPrompt = async () => {
    if (isPlaying) { stop(); return; }
    if (!audio) return;
    const protectedMedia = audio.startsWith("/api/exam-media/");
    const token = protectedMedia ? await getToken() : null;
    if (protectedMedia && !token) { setError("Sign in again to play this recording."); return; }
    setError("");
    play({ url: audio, text: question.question, headers: token ? { Authorization: `Bearer ${token}` } : undefined });
  };
  const submit = async () => {
    if (saving || answer == null || (typeof answer === "string" && !answer.trim())) return;
    setSaving(true);
    setError("");
    try {
      const token = await getToken();
      if (!token) throw new Error("Sign in to save your answer.");
      const receipt = await apiFetch<Feedback>("/api/mobile/profile/review/retry", {
        method: "POST", token,
        body: { attemptId: question.attemptId, questionId: question.databaseId, dueAt: question.dueAt, answer },
      });
      if (typeof receipt?.correct !== "boolean") throw new Error("Couldn’t confirm the retry. Try again.");
      setFeedback(receipt);
      void client.invalidateQueries({ queryKey: ["mobile-review-retry", userId], refetchType: "none" });
      void client.invalidateQueries({ queryKey: ["mobile-review-queue", userId] });
      void client.invalidateQueries({ queryKey: ["mobile-exam-history", userId] });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Couldn’t check this answer.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <View style={styles.card}>
      <Text style={styles.label}>{question.examTitle}</Text>
      <Text style={styles.title}>{question.question}</Text>
      {!!presentation?.body?.length && <Text style={styles.body}>{presentation.body.map(part => part.text).join("")}</Text>}
      {!!presentation?.statement?.length && <Text style={styles.body}>{presentation.statement.map(part => part.text).join("")}</Text>}
      {!!question.pinyin && <Text style={styles.body}>{question.pinyin}</Text>}
      {!!audio && (
        <Pressable accessibilityRole="button" style={styles.option} onPress={playPrompt}>
          <Text style={styles.label}>{isPlaying ? "Stop recording" : question.audioUrl ? "Play audio" : "Play paper recording"}</Text>
          {!question.audioUrl && <Text style={styles.body}>Listen for question {question.id}.</Text>}
        </Pressable>
      )}
      {pictures.map(url => <QuestionPicture key={url} url={url} label={`Question ${question.id} illustration`} />)}
      {question.presentation?.responseMode === "TEXT_EXACT" ? (
        <TextInput accessibilityLabel="Type your answer" value={typeof answer === "string" ? answer : ""} onChangeText={setAnswer} maxLength={500} editable={!saving && !feedback} style={styles.option} />
      ) : question.options.map((option, index) => (
        <Pressable key={index} accessibilityRole="button" accessibilityState={{ selected: answer === index }} onPress={() => setAnswer(index)} disabled={saving || Boolean(feedback)} style={[styles.option, answer === index && styles.selected]}>
          {presentation?.optionImages?.[index] && (
            <QuestionPicture url={presentation.optionImages[index]} label={`Option ${String.fromCharCode(65 + index)}`} />
          )}
          <Text style={styles.body}>{presentation?.optionRuby?.[index]?.map(part => part.text).join("") || option}</Text>
        </Pressable>
      ))}
      {!!error && <Text accessibilityLiveRegion="polite" style={styles.body}>{error}</Text>}
      {feedback ? <>
        <Text accessibilityLiveRegion="polite" style={styles.label}>{feedback.correct ? "Correct · cleared from retries" : "Try this again in three days."}</Text>
        {!!feedback.correctAnswer && <Text style={styles.body}>Correct answer: {feedback.correctAnswer}</Text>}
        {!!feedback.explanation && <Text style={styles.body}>{feedback.explanation}</Text>}
        <Pressable accessibilityRole="button" style={styles.option} onPress={() => next(feedback.correct)}><Text style={styles.label}>{last ? "Finish retry" : "Next question"}</Text></Pressable>
      </> : <Pressable accessibilityRole="button" style={styles.option} disabled={saving || answer == null || (typeof answer === "string" && !answer.trim())} onPress={submit}><Text style={styles.label}>{saving ? "Checking…" : "Check answer"}</Text></Pressable>}
    </View>
  );
}
export default withLearningAccess(RetryPractice);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: { padding: SPACING.xl },
  card: { borderWidth: 1, borderColor: PAPER_THEME.border, borderRadius: RADII.lg, padding: SPACING.lg, backgroundColor: PAPER_THEME.cardSolid, gap: 12 },
  title: { fontFamily: FONTS.serif, fontSize: 26, color: PAPER_THEME.ink },
  body: { fontFamily: FONTS.outfit, color: PAPER_THEME.ink },
  label: { fontFamily: FONTS.outfitSemiBold, color: PAPER_THEME.jade[600] },
  option: { padding: 12, borderWidth: 1, borderColor: PAPER_THEME.borderStrong, borderRadius: RADII.md, color: PAPER_THEME.ink },
  selected: { backgroundColor: PAPER_THEME.jade[100] },
});
