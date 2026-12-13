import { FixedStudyHeader } from "@/components/FixedStudyHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { recordPractice } from "@/features/home/practice";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { randomUUID } from "expo-crypto";
import { StatusBar } from "expo-status-bar";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, Volume2 } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { apiFetch } from "@/api/client";
import { buildVocabularyQuizOptions } from "../../../lib/vocabulary-quiz";
import type { MobileVocabularyItem, MobileVocabularyResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { useMandarioAudio } from "@/audio/useMandarioAudio";
import { updateSavedWord } from "@/features/vocabulary/savedWords";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

const HSK_LEVELS = [1, 2, 3, 4, 5, 6] as const;

// The web carousel's HSK ink/accent pairs, without browser CSS gradients.
const LEVEL_INK = [
  ["#0d3a2f", "#34d399"], ["#3f290b", "#fbbf24"], ["#132c52", "#60a5fa"],
  ["#321847", "#f472b6"], ["#134e4a", "#5eead4"], ["#134e4a", "#5eead4"],
];
type Filter = "all" | "saved" | "new" | "due";
type Rating = { operationId: string; expectedUserId: string; vocabularyId: string; correct: boolean };
type Answer = { prompt: MobileVocabularyItem; option: string; options: string[] };
type DeckData = MobileVocabularyResponse & { decks?: { number: number; title: string }[] };
const normalize = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();

export default function VocabularyScreen() {
  const { userId } = useMandarioAuth();
  const { track, level, lesson, due, saved } = useLocalSearchParams<{
    track?: string; level?: string; lesson?: string; due?: string; saved?: string;
  }>();
  const validLevel = level && /^[1-6]$/.test(level) ? level : "";
  const validLesson = lesson && /^[1-9]\d{0,2}$/.test(lesson) ? lesson : "";
  const deck = track && /^(hsk-[1-6]|elementary-1)$/.test(track) ? track
    : validLesson ? "hsk-" + (validLevel || "1") : "";
  const scope = deck ? "track=" + deck + (validLesson ? "&lesson=" + validLesson : "")
    : validLevel ? "level=" + validLevel : "";
  const filter = due === "1" ? "due" : saved === "1" ? "saved" : "all";
  return <Deck key={[userId,scope,filter,saved].join(":")} initialScope={scope} initialFilter={filter}
    savedDue={saved === "1" && due === "1"} />;
}

function Deck({ initialScope, initialFilter, savedDue }: { initialScope: string; initialFilter: Filter; savedDue: boolean }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { getToken, isSignedIn, userId } = useMandarioAuth();
  const { play } = useMandarioAudio();
  const [scope, setScope] = useState(initialScope);
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const dueOnly = filter === "due";
  const [query, setQuery] = useState("");
  const [quiz, setQuiz] = useState(false);
  const [round, setRound] = useState(0);
  const [answer, setAnswer] = useState<Answer>();
  const pendingChoice = useRef<Answer | undefined>(undefined);
  const [browsePage, setBrowsePage] = useState<number | null>(null);
  const [base, lesson] = scope.split("&lesson=");
  const track = base.startsWith("track=") ? base.slice(6) : base ? "hsk-" + base.slice(6) : "";
  const [showPinyin, setShowPinyin] = useState(true);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const flip = useSharedValue(0);
  const slide = useSharedValue(0);
  const slideStyle = useAnimatedStyle(() => ({ transform: [{ translateX: slide.value }] }));
  const start = useRef<{x: number; y: number} | null>(null);
  const swiped = useRef(false);

  const toggleFlip = () => {
    if (swiped.current) { swiped.current = false; return; }
    const next = !revealed;
    setRevealed(next);
    flip.value = withSpring(next ? 180 : 0, { damping: 16, stiffness: 140 });
    Haptics.selectionAsync().catch(() => {});
  };

  const frontFlipStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1200 },
      { rotateY: `${flip.value}deg` },
    ],
    opacity: interpolate(flip.value, [0, 89, 90, 180], [1, 1, 0, 0]),
  }));

  const backFlipStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1200 },
      { rotateY: `${flip.value - 180}deg` },
    ],
    opacity: interpolate(flip.value, [0, 89, 90, 180], [0, 0, 1, 1]),
  }));

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["mobile-vocabulary", scope, dueOnly, userId],
    queryFn: async () => {
      const token = await getToken();
      const q = [scope, dueOnly && "due=1"].filter(Boolean).join("&");
      const response = await apiFetch<DeckData>(`/api/mobile/vocabulary?${q}`, {
        token,
      });
      if (!Array.isArray(response?.items) || !Array.isArray(response.savedWords)) throw new Error("Deck unavailable");
      return response;
    },
  });

  const savedSet = useMemo(() => new Set(data?.savedWords.map(w => w.hanzi)), [data]);
  const items = useMemo(() => {
    const search = normalize(query);
    const seen = new Set<string>();
    return (data?.items ?? []).filter(item => {
      if (filter === "new" && item.progress != null) return false;
      if (search && ![item.hanzi, item.pinyin, item.english].some(text => normalize(text).includes(search))) return false;
      if (filter === "saved" || (filter === "due" && savedDue)) {
        if (!savedSet.has(item.hanzi) || seen.has(item.hanzi)) return false;
        seen.add(item.hanzi);
      }
      return true;
    });
  }, [data, query, filter, savedSet, savedDue]);
  const current = items[index % Math.max(items.length, 1)];
  const prompt = answer?.prompt ?? current;
  const [ink, accent] = LEVEL_INK[(prompt?.hskLevel ?? 1)-1] ?? LEVEL_INK[0];
  const quizOptions = useMemo(() => !quiz ? [] : answer?.options ??
    buildVocabularyQuizOptions(prompt ?? null, items, data?.items ?? [], round).options,
    [quiz, answer, prompt, items, data, round]);
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const [uncertain, setUncertain] = useState<Rating>();
  const [storageReady, setStorageReady] = useState(false);
  const [storageRead, retryStorageRead] = useState(0);
  const storagePrefix = userId ? `mandario:vocabulary-answer:${encodeURIComponent(userId)}:` : null;
  useEffect(() => {
    if (!storagePrefix) { setStorageReady(true); return; }
    let active = true;
    setStorageReady(false);
    void (async () => {
      const keys = await AsyncStorage.getAllKeys();
      const next = keys.filter(key => key.startsWith(storagePrefix)).sort()[0];
      const value = next && await AsyncStorage.getItem(next);
      const rating: Rating | undefined = value ? JSON.parse(value) : undefined;
      if (rating && (rating.expectedUserId !== userId || next !== storagePrefix + rating.operationId ||
          typeof rating.vocabularyId !== "string" || typeof rating.correct !== "boolean")) throw Error("Invalid saved answer");
      if (active) { setUncertain(rating); setStorageReady(true); }
    })().catch(() => { if (active) setMessage("Couldn’t read your saved answer on this device."); });
    return () => { active = false; };
  }, [storagePrefix, userId, storageRead]);
  const [message, setMessage] = useState("");
  const bookmark = useMutation({
    mutationFn: async () => {
      if (!current || !isSignedIn) throw new Error("Sign in to save words.");
      await updateSavedWord(queryClient, apiFetch, await getToken(), savedSet.has(current.hanzi) ? "remove" : "save", {
        hanzi: current.hanzi, pinyin: current.pinyin, meaning: current.english,
      });
    },
  });
  const blocked = !storageReady || saving || !!uncertain || bookmark.isPending;
  const resetFlip = () => {
    setRevealed(false);
    flip.value = 0;
  };

  function resetStudy() {
    setIndex(0);
    setAnswer(undefined);
    pendingChoice.current = undefined;
    resetFlip();
    setMessage("");
    setBrowsePage(null);
    bookmark.reset();
  }
  function changeScope(next: string) {
    setScope(next);
    setQuery("");
    resetStudy();
  }
  const move = (direction: number) => {
    if (blocked || items.length < 2) return;
    resetFlip();
    setIndex((index + items.length + direction) % items.length);
    slide.value = direction * 64;
    slide.value = withSpring(0, { damping: 19, stiffness: 170 });
    void Haptics.selectionAsync().catch(() => {});
  };
  function pill(label: string, active: boolean, press: () => void) {
    return <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: active, disabled: blocked }}
      disabled={blocked} onPress={press} style={[styles.pill, active && styles.pillActive]}>
      <Text style={[styles.pillText, active && styles.pillTextActive]}>{label}</Text>
    </Pressable>;
  }
  const refreshProgress = async () => {
    for (const key of ["mobile-quick-review", "mobile-vocab-progress", "mobile-profile", "mobile-bootstrap"]) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
    await queryClient.invalidateQueries({ queryKey: ["mobile-vocabulary"] });
  };
  const submitRating = async (rating: Rating, token: string) => {
    const result = await apiFetch<{ operationId: string; progress: { masteryLevel: number } }>("/api/vocabulary/progress", {
      method: "POST", token, body: rating,
    });
    if (result?.operationId !== rating.operationId || !Number.isInteger(result?.progress?.masteryLevel)) {
      throw Error("Unconfirmed answer");
    }
    recordPractice(rating.expectedUserId, "word:" + rating.vocabularyId);
    await AsyncStorage.removeItem(storagePrefix + rating.operationId);
    setUncertain(undefined);
    if (pendingChoice.current?.prompt.id === rating.vocabularyId) {
      // Due/New may shed this card on refresh; hold its original options until Next.
      setAnswer(pendingChoice.current);
      pendingChoice.current = undefined;
    } else if (current?.id === rating.vocabularyId) {
      resetFlip();
      if (!dueOnly && filter !== "new") setIndex((index + 1) % items.length);
    }
    await refreshProgress();
    setMessage("Vocabulary progress saved.");
    retryStorageRead(value => value + 1);
    void Haptics.notificationAsync(rating.correct ? Haptics.NotificationFeedbackType.Success
      : Haptics.NotificationFeedbackType.Warning).catch(() => {});
  };

  const handleRate = async (correct: boolean, option?: string) => {
    if (!current || blocked || busy.current || answer) return;
    const choice = option === undefined ? undefined : { prompt: current, option, options: quizOptions };
    if (!isSignedIn) {
      if (choice) setAnswer(choice);
      else {
        resetFlip();
        setIndex((index + 1) % items.length);
      }
      return;
    }
    busy.current = true;
    setSaving(true);
    setMessage("");
    try {
      const token = await getToken();
      if (!token || !userId || !storagePrefix) {
        setMessage("Sign in again to save this answer.");
        return;
      }
      const rating = { operationId: randomUUID(), expectedUserId: userId, vocabularyId: current.id, correct };
      await AsyncStorage.setItem(storagePrefix + rating.operationId, JSON.stringify(rating));
      pendingChoice.current = choice;
      setUncertain(rating);
      await submitRating(rating, token);
    } catch {
      setMessage("Couldn’t confirm your answer. Please try again.");
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  const retryRating = async () => {
    if (!uncertain || busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      const token = await getToken();
      if (!token) throw Error("Sign in required");
      await submitRating(uncertain, token);
    } catch {
      setMessage("Couldn’t confirm your answer. Please try again.");
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <FixedStudyHeader topPadding={SPACING.lg}>
        <Text style={styles.kicker}>SPACED REPETITION DECK</Text>
      </FixedStudyHeader>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text accessibilityRole="header" style={styles.title}>Vocabulary Studio</Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <Pressable
            accessibilityRole="button"
            style={styles.toolPill}
            onPress={() => router.push("/vocabulary/word-bank")}
          >
            <Text style={styles.toolPillText}>Word Bank</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={styles.toolPill}
            onPress={() => router.push(scope ? `/vocabulary/progress?${scope}` : "/vocabulary/progress")}
          >
            <Text style={styles.toolPillText}>Progress</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={styles.toolPill}
            onPress={() => router.push("/quizzes")}
          >
            <Text style={styles.toolPillText}>Quizzes</Text>
          </Pressable>
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: showPinyin }}
            style={styles.toolPill}
            onPress={() => setShowPinyin((v) => !v)}
          >
            <Text style={styles.toolPillText}>
              {showPinyin ? "Pinyin: On" : "Pinyin: Off"}
            </Text>
          </Pressable>
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {pill("All levels", !scope, () => changeScope(""))}
          {HSK_LEVELS.map(lvl => pill("HSK " + lvl, track === "hsk-" + lvl, () => changeScope("level=" + lvl)))}
          {pill("Elementary I", track === "elementary-1", () => changeScope("track=elementary-1"))}
        </ScrollView>
        {track && !!data?.decks?.length && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {pill("All lessons", !lesson, () => changeScope(base))}
            {data.decks.map(d => pill("Lesson " + d.number, String(d.number) === lesson,
              () => changeScope("track=" + track + "&lesson=" + d.number)))}
          </ScrollView>
        )}
        <TextInput
          style={styles.search}
          accessibilityLabel="Search vocabulary"
          placeholder="Search hanzi, pinyin, or English"
          placeholderTextColor={PAPER_THEME.subtle}
          autoCapitalize="none"
          editable={!blocked}
          value={query}
          onChangeText={value => {setQuery(value); resetStudy();}}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {pill("All words", filter === "all", () => {setFilter("all"); resetStudy();})}
          {pill(savedDue ? "Saved due" : "Due only", dueOnly, () => {setFilter(dueOnly ? "all" : "due"); resetStudy();})}
          {isSignedIn && pill("Saved", filter === "saved", () => {setFilter("saved"); resetStudy();})}
          {pill("New", filter === "new", () => {setFilter("new"); resetStudy();})}
        </ScrollView>
        <View style={styles.actionRow}>
          {pill("Flashcards", !quiz, () => {setQuiz(false); resetStudy();})}
          {pill("Quick Quiz", quiz, () => {setQuiz(true); resetStudy();})}
        </View>

        {!isSignedIn && <Text style={styles.muted}>Sign in to save your answers and see due cards.</Text>}
        {saving ? <Text accessibilityLiveRegion="polite" style={styles.muted}>{uncertain ? "Checking progress…" : "Saving your answer…"}</Text>
          : !!message && <Text accessibilityLiveRegion="polite" style={styles.muted}>{message}</Text>}
        {uncertain && !saving && <Pressable accessibilityRole="button" onPress={retryRating}>
          <Text style={styles.muted}>Retry saving your last answer</Text>
        </Pressable>}
        {!storageReady && !!message && <Pressable accessibilityRole="button" onPress={() => retryStorageRead(value => value + 1)}><Text style={styles.muted}>Retry loading saved answers</Text></Pressable>}
        {bookmark.isError && <Text accessibilityLiveRegion="polite" style={styles.muted}>
          {/word bank/i.test(bookmark.error.message) ? bookmark.error.message : "Couldn’t confirm the bookmark. Try again."}
        </Text>}
        {isLoading ? (
          <ScreenSkeleton variant={quiz ? "practice" : "flashcard"} label={quiz ? "Loading quick quiz" : "Loading flashcards"} />
        ) : isError || (isSignedIn && data?.previewMode) ? (
          <Pressable accessibilityRole="button" onPress={() => void refetch()}>
            <Text style={styles.muted}>Couldn’t load your flashcards. Try again</Text>
          </Pressable>
        ) : !isSignedIn && dueOnly ? null
        : quiz && prompt ? (
          <View style={styles.quiz}>
            <Text style={styles.kicker}>QUICK QUIZ · HSK {prompt.hskLevel}</Text>
            <Text style={styles.quizPrompt}>{prompt.hanzi}</Text>
            {showPinyin && <Text style={styles.pinyin}>{prompt.pinyin}</Text>}
            {quizOptions.length < 2 ? (
              <Text style={styles.muted}>Choose a larger deck to practise with at least two distinct meanings.</Text>
            ) : quizOptions.map(option => (
              <Pressable key={option} accessibilityRole="button"
                accessibilityState={{ selected: answer?.option === option, disabled: blocked || !!answer }}
                style={[styles.option, !!answer && option === prompt.english && styles.correct,
                  answer?.option === option && option !== prompt.english && styles.incorrect]}
                disabled={blocked || !!answer}
                onPress={() => handleRate(option === prompt.english, option)}>
                <Text style={styles.english}>{option}</Text>
              </Pressable>
            ))}
            {answer && <>
              <Text accessibilityLiveRegion="polite" style={styles.muted}>{answer.option === prompt.english
                ? "Correct!" : "Not quite. The correct answer is “" + prompt.english + "”."}</Text>
              <Pressable accessibilityRole="button" disabled={blocked} style={[styles.primaryBtn, {flex: 0}]} onPress={() => {
                const remaining = items.findIndex(w => w.id === prompt.id);
                setIndex(remaining === -1 ? Math.min(index, Math.max(0, items.length-1)) : (remaining + 1) % items.length);
                setAnswer(undefined);
                setRound(value => value + 1);
              }}>
                <Text style={styles.primaryBtnText}>{items.length ? "Next question" : "Finish quiz"}</Text>
              </Pressable>
            </>}
          </View>
        ) : current ? (
          <View style={styles.deckWrap}>
            <Animated.View style={slideStyle}>
            <Pressable style={styles.flipStage} accessibilityRole="button"
              accessibilityLabel={current.hanzi + (showPinyin ? ", " + current.pinyin : "") +
                (revealed ? ", " + current.english + ", hide meaning" : ", reveal meaning")}
              accessibilityState={{expanded: revealed}}
              onTouchStart={event => {
                const { pageX, pageY } = event.nativeEvent;
                start.current = { x: pageX, y: pageY };
                swiped.current = false;
              }}
              onTouchMove={event => {
                if (!start.current || blocked || items.length < 2) return;
                const dx = event.nativeEvent.pageX - start.current.x;
                const dy = event.nativeEvent.pageY - start.current.y;
                if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) {
                  swiped.current = true;
                  slide.value = Math.max(-100, Math.min(100, dx * 0.6));
                }
              }}
              onTouchCancel={() => { start.current = null; slide.value = withSpring(0); }}
              onTouchEnd={event => {
                const dx = event.nativeEvent.pageX - (start.current?.x ?? event.nativeEvent.pageX);
                start.current = null;
                if (swiped.current && Math.abs(dx) >= 44) move(dx > 0 ? -1 : 1);
                else slide.value = withSpring(0);
              }}
              onPress={toggleFlip}>
              <Animated.View
                pointerEvents={revealed ? "none" : "auto"}
                accessibilityElementsHidden={revealed}
                importantForAccessibility={revealed ? "no-hide-descendants" : "auto"}
                style={[styles.card, {backgroundColor: ink}, revealed && styles.flipFace, frontFlipStyle]}
              >
                <View style={styles.cardTop}>
                  <Text style={[styles.cardMeta, {color: accent}]}>MANDARIO · HSK {current.hskLevel}</Text>
                  <Text style={styles.cardMeta}>{current.partOfSpeech ?? "VOCABULARY"}</Text>
                </View>
                <Text numberOfLines={1} adjustsFontSizeToFit style={styles.hanzi}>{current.hanzi}</Text>
                {showPinyin ? (
                  <Text style={[styles.pinyin, {color: accent}]}>{current.pinyin}</Text>
                ) : null}
                <Text style={styles.tapHint}>Tap to reveal · Swipe to browse</Text>
              </Animated.View>

              <Animated.View
                pointerEvents={revealed ? "auto" : "none"}
                accessibilityElementsHidden={!revealed}
                importantForAccessibility={!revealed ? "no-hide-descendants" : "auto"}
                style={[styles.card, {backgroundColor: ink}, !revealed && styles.flipFace, backFlipStyle]}
              >
                <View style={styles.cardTop}>
                  <Text style={[styles.cardMeta, {color: accent}]}>
                    {current.hanzi}{showPinyin ? " · " + current.pinyin : ""}
                  </Text>
                  <Text style={styles.cardMeta}>MEANING</Text>
                </View>
                <View style={styles.answerBox}>
                  <Text style={[styles.english, {color: "#ffffff"}]}>{current.english}</Text>
                  {current.exampleHanzi ? (
                    <Text style={styles.example}>{current.exampleHanzi}</Text>
                  ) : null}
                  {showPinyin && current.examplePinyin && <Text style={styles.exampleEn}>{current.examplePinyin}</Text>}
                  {current.exampleEnglish ? (
                    <Text style={styles.exampleEn}>
                      {current.exampleEnglish}
                    </Text>
                  ) : null}
                </View>
                <Text style={styles.tapHint}>Tap to flip back</Text>
              </Animated.View>
            </Pressable>
            </Animated.View>
            <View style={styles.nav}>
              <Pressable accessibilityRole="button" accessibilityLabel="Previous flashcard"
                style={styles.navButton} disabled={blocked || items.length < 2} onPress={() => move(-1)}>
                <Text style={styles.english}>←</Text>
              </Pressable>
              <Pressable accessibilityRole="button" style={styles.audioBtn} accessibilityLabel={"Hear " + current.hanzi}
                onPress={() => play({ url: current.audioUrl, text: current.hanzi })}>
                <Volume2 color={PAPER_THEME.vermilion[600]} size={19} />
              </Pressable>
              <Text style={styles.navCount} accessibilityLiveRegion="polite">
                {(index % items.length) + 1} / {items.length}{"\n"}{current.progress ? "Mastery " + current.progress.masteryLevel + "/5" : "New word"}
              </Text>
              <Pressable accessibilityRole="button" style={styles.audioBtn}
                accessibilityState={{ selected: savedSet.has(current.hanzi), disabled: blocked || !isSignedIn }}
                disabled={blocked || !isSignedIn}
                accessibilityLabel={(savedSet.has(current.hanzi) ? "Remove " : "Save ") + current.hanzi}
                onPress={() => bookmark.mutate()}>
                <Bookmark color={savedSet.has(current.hanzi) ? PAPER_THEME.jade[600] : PAPER_THEME.subtle}
                  fill={savedSet.has(current.hanzi) ? PAPER_THEME.jade[600] : "transparent"} size={19} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Next flashcard"
                style={styles.navButton} disabled={blocked || items.length < 2} onPress={() => move(1)}>
                <Text style={styles.english}>→</Text>
              </Pressable>
            </View>
            <View style={styles.actionRow}>
              <Pressable
                accessibilityRole="button"
                style={styles.secondaryBtn}
                disabled={blocked}
                onPress={() => handleRate(false)}
              >
                <Text style={styles.secondaryBtnText}>Still learning</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                style={styles.primaryBtn}
                disabled={blocked}
                onPress={() => handleRate(true)}
              >
                <Text style={styles.primaryBtnText}>Got it</Text>
              </Pressable>
            </View>
            {pill(browsePage === null ? "Browse deck" : "Hide deck", browsePage !== null, () =>
              setBrowsePage(browsePage === null ? Math.floor(index / 12) : null))}
            {browsePage !== null && <View style={styles.deckList}>
              {items.slice(browsePage * 12, browsePage * 12 + 12).map((word, offset) => (
                <Pressable key={word.id} accessibilityRole="button" disabled={blocked}
                  accessibilityState={{selected: word.id === current.id}}
                  onPress={() => {resetFlip(); setIndex(browsePage * 12 + offset); setBrowsePage(null);}}
                  style={[styles.option, word.id === current.id && styles.correct]}>
                  <Text style={styles.secondaryBtnText}>{word.hanzi}{showPinyin ? " · " + word.pinyin : ""}</Text>
                  <Text style={styles.muted}>{word.progress ? word.progress.masteryLevel + "/5" : "New"}</Text>
                </Pressable>
              ))}
              <View style={styles.actionRow}>
                {browsePage > 0 && pill("Previous page", false, () => setBrowsePage(browsePage-1))}
                {(browsePage+1)*12 < items.length && pill("Next page", false, () => setBrowsePage(browsePage+1))}
              </View>
            </View>}
          </View>
        ) : (
          <Text style={styles.muted}>
            {query.trim() ? "No matching words. Try another search."
              : filter === "saved" ? "No saved words in this deck."
              : filter === "new" ? "You’ve practised every word in this deck."
              : dueOnly
              ? "No due cards right now."
              : "No vocabulary items for this level yet."}
          </Text>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: { paddingHorizontal: SPACING.xl, paddingTop: SPACING.xs, paddingBottom: SPACING.xxxl, gap: SPACING.md },
  kicker: {
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    letterSpacing: 1.6,
    color: PAPER_THEME.vermilion[600],
  },
  title: { fontFamily: FONTS.serif, fontSize: 34, color: PAPER_THEME.ink },
  filterRow: { gap: SPACING.sm },
  toolPill: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: PAPER_THEME.borderStrong,
    backgroundColor: PAPER_THEME.cardSolid,
  },
  toolPillText: { fontFamily: FONTS.monoMedium, fontSize: 11, color: PAPER_THEME.ink },
  pill: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
    backgroundColor: PAPER_THEME.card,
  },
  pillActive: {
    backgroundColor: PAPER_THEME.vermilion[500],
    borderColor: PAPER_THEME.vermilion[500],
  },
  pillText: { fontFamily: FONTS.monoMedium, fontSize: 12, color: PAPER_THEME.ink },
  pillTextActive: { color: "#ffffff" },
  muted: { fontFamily: FONTS.outfit, fontSize: 14, color: PAPER_THEME.muted },
  search: { borderRadius: RADII.pill, borderWidth: 1, borderColor: PAPER_THEME.borderStrong,
    paddingHorizontal: SPACING.lg, minHeight: 44, color: PAPER_THEME.ink, backgroundColor: PAPER_THEME.cardSolid },
  nav: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  navCount: { flex: 1, textAlign: "center", fontSize: 13, color: PAPER_THEME.muted, fontFamily: FONTS.outfit },
  navButton: { minWidth: 44, minHeight: 44, justifyContent: "center", borderRadius: RADII.pill, backgroundColor: PAPER_THEME.cardSolid },
  quiz: { padding: SPACING.xl, gap: SPACING.md, backgroundColor: PAPER_THEME.cardSolid, borderRadius: RADII.xl },
  quizPrompt: { fontSize: 40, color: PAPER_THEME.ink, fontWeight: "600" },
  option: { flexDirection: "row", justifyContent: "space-between", gap: SPACING.md,
    borderWidth: 1, borderColor: PAPER_THEME.border, padding: SPACING.lg, borderRadius: RADII.lg, minHeight: 48 },
  correct: { borderColor: PAPER_THEME.jade[500], backgroundColor: PAPER_THEME.jade[50] },
  incorrect: { borderColor: PAPER_THEME.vermilion[500], backgroundColor: PAPER_THEME.vermilion[50] },
  deckList: { gap: SPACING.sm },
  deckWrap: { gap: SPACING.md },
  flipStage: { minHeight: 284 },
  flipFace: {
    ...StyleSheet.absoluteFillObject,
    backfaceVisibility: "hidden",
  },
  card: {
    minHeight: 284,
    backfaceVisibility: "hidden",
    gap: SPACING.lg,
    backgroundColor: PAPER_THEME.cardSolid,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
    padding: SPACING.xxl,
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTop: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardMeta: { flexShrink: 1, fontFamily: FONTS.mono, fontSize: 11, color: "#e4e4e7" },
  audioBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: PAPER_THEME.vermilion[50],
    alignItems: "center",
    justifyContent: "center",
  },
  hanzi: { fontSize: 56, fontWeight: "600", color: "#ffffff", marginTop: SPACING.lg },
  pinyin: { fontFamily: FONTS.monoMedium, fontSize: 18, color: PAPER_THEME.vermilion[600], marginBottom: SPACING.md },
  answerBox: {
    width: "100%",
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.23)",
    paddingTop: SPACING.md,
    alignItems: "center",
    gap: 6,
  },
  english: { flexShrink: 1, fontFamily: FONTS.outfitSemiBold, fontSize: 18, color: PAPER_THEME.ink, textAlign: "center" },
  example: { fontSize: 17, color: "#ffffff", textAlign: "center" },
  exampleEn: { fontFamily: FONTS.outfit, fontSize: 14, color: "#e4e4e7", textAlign: "center" },
  tapHint: { fontFamily: FONTS.mono, fontSize: 11, color: "#e4e4e7", textAlign: "center" },
  actionRow: { flexDirection: "row", gap: SPACING.md },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: PAPER_THEME.borderStrong,
    backgroundColor: PAPER_THEME.card,
    alignItems: "center",
  },
  secondaryBtnText: { fontFamily: FONTS.outfitSemiBold, fontSize: 14, color: PAPER_THEME.ink },
  primaryBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: RADII.pill,
    backgroundColor: PAPER_THEME.jade[500],
    alignItems: "center",
  },
  primaryBtnText: { fontFamily: FONTS.outfitSemiBold, fontSize: 14, color: "#ffffff" },
});
