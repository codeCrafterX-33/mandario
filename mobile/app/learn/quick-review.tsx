import { recordPractice } from "@/features/home/practice";
import React, { useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, X } from "lucide-react-native";
import { StatusBar } from "expo-status-bar";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/api/client";
import type { MobileQuickReviewResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { StudioHeader } from "@/components/StudioHeader";
import { SkeletonBar } from "@/components/ScreenSkeleton";
import { StudyPainting } from "@/components/StudyPainting";
import { CoursePinyinText } from "@/features/learn/CoursePinyinText";
import { lessonTitleRuby, lessonToneColors } from "@/features/learn/lessonPresentation";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

type ReviewAnswer = { id: string; dueAt: string; selected: string };
type ReviewReceipt = { saved: true; correct: boolean } | { saved: false; reason: "stale" };
type ReviewItem = MobileQuickReviewResponse["items"][number];

function useReviewLayout() {
  const { width, height, fontScale = 1 } = useWindowDimensions();
  return { width, fontScale, compact: height < 720, stacked: width < 320 * fontScale };
}

// Only the round is pending. Keep the real painting, header and navigation
// mounted; no shimmer, pretend answers, or fabricated progress.
function ReviewSkeleton({ label }: { label: string }) {
  const { compact, stacked, fontScale, width } = useReviewLayout();
  const size = compact ? styles.smallWord.fontSize : styles.word.fontSize;
  const glyph = Math.min(size * fontScale, (width - 2 * SPACING.xl - SPACING.sm) / 2);
  return (
    <View accessible accessibilityRole="progressbar" accessibilityState={{ busy: true }}
      accessibilityLabel={label} accessibilityLiveRegion="polite" pointerEvents="none">
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.round}>
        <View style={[styles.tools, stacked && styles.stacked]}>
          <View style={[styles.progress, !stacked && styles.flex]}>
            <View style={styles.progressRow}>
              <SkeletonBar w="48%" h={SPACING.lg * fontScale} />
              <SkeletonBar w="20%" />
            </View>
            <View style={styles.track}>
              {[0, 1, 2, 3].map(i => <View key={i} style={styles.step} />)}
            </View>
          </View>
          <View style={styles.toggle}>
            <SkeletonBar w={48} h={SPACING.md} />
            <SkeletonBar w={48} h={SPACING.xxl} />
          </View>
        </View>
        <View style={[styles.promptGroup, compact && styles.compactPrompt, styles.center]}>
          <SkeletonBar w="60%" h={SPACING.xl * fontScale} />
          <View style={[styles.question, styles.center]}>
            <View style={styles.glyphs}>
              <SkeletonBar w={glyph} h={glyph} /><SkeletonBar w={glyph} h={glyph} />
            </View>
            <View style={[styles.hint, styles.center]}><SkeletonBar w={96} color={PAPER_THEME.border} /></View>
          </View>
        </View>
        <View style={styles.choices}>
          {(["48%", "78%", "34%", "56%"] as const).map(w => (
            <View key={w} style={[styles.choice, compact && styles.compactChoice]}>
              <SkeletonBar w={SPACING.md} />
              <View style={styles.flex}><SkeletonBar w={w} h={SPACING.lg * fontScale} /></View>
              <SkeletonBar w={SPACING.xl} h={SPACING.xl} color={PAPER_THEME.border} />
            </View>
          ))}
        </View>
        <View style={styles.footer}>
          <View style={[styles.action, styles.disabled]}>
            <SkeletonBar w="32%" h={SPACING.lg * fontScale} color={PAPER_THEME.jade[200]} />
          </View>
        </View>
      </View>
    </View>
  );
}

function Action({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }} onPress={onPress}
      style={({ pressed }) => [styles.action, disabled && styles.disabled, pressed && styles.pressed]}>
      <Text style={[styles.actionLabel, disabled && styles.disabledLabel]}>{label}</Text>
    </Pressable>
  );
}

function PromptReading({ item }: { item: ReviewItem }) {
  if (!item.sentence) return null;
  // A word can have several readings. Prefer this exact course entry over
  // guessing from its characters. Never pass an answer into a cloze hint.
  if (item.kind !== "Grammar" && item.pinyin?.trim()) {
    const ruby = lessonTitleRuby(item.sentence, item.pinyin);
    return <Text style={styles.reading} accessibilityLabel={item.pinyin}>
      {ruby ? ruby.map(({ reading, tone }, i) => (
        <Text key={i} style={{ color: lessonToneColors[tone] }}>{i ? " " : ""}{reading}</Text>
      )) : item.pinyin}
    </Text>;
  }
  // Older servers omit word readings. The lesson renderer leaves blanks intact.
  return <CoursePinyinText text={item.sentence.replace(/＿/g, "_")} pinyinOnly showPinyin
    style={styles.word} pinyinStyle={styles.reading} />;
}

export default function QuickReviewScreen() {
  const { getToken, isConfigured, isLoaded, isSignedIn, userId } = useMandarioAuth();
  const router = useRouter();
  const { bottom, left = 0, right = 0 } = useSafeAreaInsets();
  const scroll = useRef<ScrollView>(null);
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
      <StudyPainting page="vocabulary" />
      <StudioHeader eyebrow="DAILY DRILL" title="Quick Review" transparent />
      <ScrollView ref={scroll} contentContainerStyle={[styles.content, {
        paddingBottom: bottom + SPACING.xxl, paddingHorizontal: Math.max(left, right, SPACING.xl),
      }]}>
        {isLoaded === false ? (
          <ReviewSkeleton label="Checking your account" />
        ) : !isSignedIn || !userId ? (
          <View style={styles.notice}>
            <Text style={styles.title}>Sign in for personalized reviews</Text>
            <Text style={styles.body}>
              Quick Review pulls your due vocabulary and recent lesson grammar once you are signed in.
            </Text>
            {isConfigured ? (
              <Action label="Sign in"
                onPress={() => router.push({ pathname: "/(auth)/sign-in", params: { returnTo: reviewPath } })} />
            ) : <Text style={styles.muted}>Account sign-in is unavailable in this preview.</Text>}
          </View>
        ) : queue.data ? (
          <ReviewRound key={userId + ":" + track} initialItems={queue.data.items} lessonTitle={queue.data.lessonTitle}
            onAdvance={() => scroll.current?.scrollTo({ y: 0, animated: false })}
            onBack={() => router.replace(track ? { pathname: "/(tabs)/learn", params: { track } } : "/(tabs)/learn")} />
        ) : queue.isError ? (
          <View style={styles.notice}>
            <Text style={styles.title}>Couldn’t load your review queue.</Text>
            <Action label="Try again" onPress={() => void queue.refetch()} />
          </View>
        ) : (
          <ReviewSkeleton label="Loading your review queue" />
        )}
      </ScrollView>
    </View>
  );
}

function ReviewRound({ initialItems, lessonTitle, onAdvance, onBack }: {
  initialItems: ReviewItem[]; lessonTitle?: string; onAdvance: () => void; onBack: () => void;
}) {
  // A background refresh must not replace a question while its answer is pending.
  const [items] = useState(initialItems);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const [showPinyin, setShowPinyin] = useState(false);
  const { width, fontScale, compact, stacked } = useReviewLayout();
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
      <View style={styles.notice} accessibilityLiveRegion="polite">
        <Text style={styles.title}>{items.length ? "Review complete" : "Nothing to review right now"}</Text>
        {items.length > 0 && <Text style={styles.body}>{score} of {items.length} correct.</Text>}
        <Action label="Back to learning" onPress={onBack} />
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

  const grammar = item.kind === "Grammar";
  const canRead = /\p{Script=Han}/u.test(item.sentence ?? "") &&
    (grammar || item.kind === "Due vocabulary" || item.kind === "Lesson vocabulary") &&
    !/pinyin|pronunciation|tone\b|拼音|声调/i.test(item.prompt);
  const characters = Array.from(item.sentence ?? "").length;
  const longWord = characters * 64 * fontScale > width - SPACING.xl * 2;

  return (
    <View style={styles.round}>
      <View style={[styles.tools, stacked && styles.stacked]}>
        <View accessible accessibilityRole="progressbar" accessibilityLabel={item.kind}
          accessibilityValue={{ min: 1, max: items.length, now: index + 1, text: `Question ${index + 1} of ${items.length}` }}
          style={[styles.progress, !stacked && styles.flex]}>
          <View style={styles.progressRow}>
            <Text style={styles.kind}>{item.kind}</Text>
            <Text style={styles.count}>{index + 1} / {items.length}</Text>
          </View>
          <View style={styles.track}>
            {items.map((_, i) => <View key={i} style={[styles.step, i <= index && styles.filled]} />)}
          </View>
        </View>
        {canRead && (
          <Pressable accessibilityRole="switch" accessibilityLabel="Pinyin"
            accessibilityHint="Show or hide the pronunciation of the question"
            accessibilityState={{ checked: showPinyin }} onPress={() => setShowPinyin(value => !value)}
            style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}>
            <Text style={styles.toggleLabel}>Pinyin</Text>
            <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Switch accessible={false} value={showPinyin} trackColor={{ true: PAPER_THEME.jade[600] }} />
            </View>
          </Pressable>
        )}
      </View>

      <View style={[styles.promptGroup, compact && styles.compactPrompt]}>
        {grammar && lessonTitle ? <Text style={styles.muted}>{lessonTitle}</Text> : null}
        <Text style={styles.prompt}>{item.prompt}</Text>
        {item.sentence ? (
          <View style={styles.question}>
            <Text accessibilityLanguage="zh-CN" style={[styles.word, (compact || longWord) && styles.smallWord,
              grammar && styles.sentence]}>{item.sentence}</Text>
            {canRead && <View style={styles.hint} accessibilityLiveRegion="polite">
              {showPinyin && <PromptReading item={item} />}
            </View>}
          </View>
        ) : null}
      </View>

      <View accessibilityRole="radiogroup" style={styles.choices}>
        {item.choices.map((choice, idx) => {
          const selected = idx === picked;
          const right = revealed && idx === item.answer;
          const wrong = revealed && selected && !correct;
          return (
            <Pressable key={idx} accessibilityRole="radio" disabled={checked}
              accessibilityLabel={right ? choice + ", correct answer" : wrong ? choice + ", incorrect" : choice}
              accessibilityState={{ checked: selected, disabled: checked }}
              style={({ pressed }) => [
                styles.choice, compact && styles.compactChoice, selected && styles.selected,
                right && styles.right, wrong && styles.wrong, pressed && styles.pressed,
              ]}
              onPress={() => setPicked(idx)}>
              <Text style={styles.letter}>{String.fromCharCode(65 + idx)}</Text>
              <Text style={[styles.option, selected && styles.chosenText]}>{choice}</Text>
              {right ? <Check size={22} color={PAPER_THEME.jade[700]} />
                : wrong ? <X size={22} color={PAPER_THEME.vermilion[700]} />
                : <View style={[styles.radio, selected && styles.marked]} />}
            </Pressable>
          );
        })}
      </View>
      <View style={styles.footer}>
        {!checked && <Action label="Check answer" disabled={picked === null} onPress={check} />}
        {save.isPending && <Text accessibilityLiveRegion="polite" style={styles.muted}>Saving answer…</Text>}
        {save.isError && <>
          <Text accessibilityLiveRegion="polite" style={styles.body}>Couldn’t confirm your answer. Your choice is still here.</Text>
          <Action label="Retry save" onPress={() => save.mutate(save.variables)} />
        </>}
        {revealed && <>
          <Text accessibilityLiveRegion="polite" style={styles.body}>
            <Text style={correct ? styles.good : styles.correction}>{correct ? "Correct. " : "Review this answer. "}</Text>
            {item.explanation}
          </Text>
          {save.data && <Text accessibilityLiveRegion="polite" style={styles.muted}>
            {save.data.saved ? "Answer saved." : "This word was already reviewed or rescheduled. No new answer was recorded."}
          </Text>}
          <Action label={index + 1 < items.length ? "Next question" : "Finish review"} onPress={() => {
            if (correct) setScore(value => value + 1);
            save.reset();
            setPicked(null);
            setChecked(false);
            checking.current = false;
            setIndex(index + 1);
            onAdvance();
          }} />
        </>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: { width: "100%", maxWidth: 600, alignSelf: "center", paddingTop: SPACING.md },
  notice: { gap: SPACING.lg, paddingTop: SPACING.xxxl },
  title: { fontFamily: FONTS.serif, fontSize: 32, textAlign: "center", color: PAPER_THEME.ink },
  body: { fontFamily: FONTS.outfit, fontSize: 17, textAlign: "center", color: PAPER_THEME.ink },
  muted: { fontFamily: FONTS.outfitMedium, fontSize: 15, textAlign: "center", color: PAPER_THEME.muted },
  round: { gap: SPACING.sm },
  center: { alignItems: "center", justifyContent: "center" },
  glyphs: { flexDirection: "row", gap: SPACING.sm, paddingVertical: SPACING.xs },
  tools: { flexDirection: "row", alignItems: "center", gap: SPACING.xxl, minHeight: 48 },
  stacked: { flexDirection: "column", alignItems: "stretch", gap: SPACING.sm },
  flex: { flex: 1 },
  progress: { gap: SPACING.sm },
  progressRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: SPACING.sm },
  kind: { fontFamily: FONTS.outfitSemiBold, fontSize: 15, flexShrink: 1, color: PAPER_THEME.ink },
  count: { fontFamily: FONTS.monoBold, fontSize: 13, color: PAPER_THEME.jade[700] },
  track: { flexDirection: "row", gap: SPACING.xs },
  step: { height: 4, flex: 1, backgroundColor: PAPER_THEME.borderStrong, borderRadius: RADII.pill },
  filled: { backgroundColor: PAPER_THEME.jade[600] },
  toggle: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: SPACING.sm },
  toggleLabel: { fontFamily: FONTS.outfitMedium, fontSize: 16, color: PAPER_THEME.ink },
  promptGroup: { gap: SPACING.md, paddingTop: SPACING.xxl, paddingBottom: SPACING.lg },
  compactPrompt: { paddingVertical: SPACING.xs, gap: SPACING.sm },
  prompt: { fontFamily: FONTS.outfitMedium, fontSize: 18, textAlign: "center", color: PAPER_THEME.ink },
  question: { gap: SPACING.sm },
  word: { textAlign: "center", fontSize: 64, fontWeight: "600", color: PAPER_THEME.ink },
  smallWord: { fontSize: 44 },
  sentence: { fontSize: 28, fontWeight: "500" },
  hint: { minHeight: 28 },
  reading: { fontFamily: FONTS.outfitSemiBold, fontSize: 21, textAlign: "center", color: PAPER_THEME.ink },
  choices: { gap: SPACING.sm },
  choice: {
    flexDirection: "row", gap: SPACING.md, alignItems: "center", minHeight: 60,
    paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md, borderWidth: 1.5,
    borderRadius: RADII.md, backgroundColor: PAPER_THEME.card, borderColor: PAPER_THEME.borderStrong,
  },
  compactChoice: { minHeight: 48, paddingVertical: SPACING.sm },
  letter: { fontFamily: FONTS.monoBold, fontSize: 14, color: PAPER_THEME.muted },
  option: { fontFamily: FONTS.outfit, fontSize: 17, flex: 1, color: PAPER_THEME.ink },
  chosenText: { fontFamily: FONTS.outfitSemiBold },
  radio: { width: 20, height: 20, borderWidth: 1.5, borderColor: PAPER_THEME.subtle, borderRadius: RADII.pill },
  marked: { borderWidth: 6, borderColor: PAPER_THEME.jade[600] },
  selected: { borderColor: PAPER_THEME.jade[600], backgroundColor: PAPER_THEME.jade[50] },
  right: { borderColor: PAPER_THEME.jade[600], backgroundColor: PAPER_THEME.jade[100] },
  wrong: { borderColor: PAPER_THEME.vermilion[600], backgroundColor: PAPER_THEME.vermilion[50] },
  good: { fontFamily: FONTS.outfitSemiBold, color: PAPER_THEME.jade[700] },
  correction: { fontFamily: FONTS.outfitSemiBold, color: PAPER_THEME.vermilion[700] },
  footer: { paddingTop: SPACING.md, gap: SPACING.sm },
  action: {
    backgroundColor: PAPER_THEME.jade[600], borderRadius: RADII.md, minHeight: 56, padding: SPACING.md,
    justifyContent: "center", alignItems: "center",
  },
  actionLabel: { fontFamily: FONTS.outfitSemiBold, textAlign: "center", fontSize: 17, color: PAPER_THEME.cardSolid },
  disabled: { backgroundColor: PAPER_THEME.jade[100] },
  disabledLabel: { color: PAPER_THEME.jade[700] },
  pressed: { opacity: 0.68 },
});
