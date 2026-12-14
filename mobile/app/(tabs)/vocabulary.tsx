import { StudyPainting } from "@/components/StudyPainting";
import { FixedStudyHeader } from "@/components/FixedStudyHeader";
import { useTabScrollInsets } from "@/components/tabClearance";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { recordPractice } from "@/features/home/practice";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { randomUUID } from "expo-crypto";
import { StatusBar } from "expo-status-bar";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Bookmark, RotateCw, Volume2 } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useReducedMotion } from "react-native-reanimated";
import { vocabularyMasteryLabel } from "../../../lib/vocabulary-carousel";
import { VocabularyFlashcardCarousel } from "@/features/vocabulary/VocabularyFlashcardCarousel";
import { apiFetch } from "@/api/client";
import { buildVocabularyQuizOptions } from "../../../lib/vocabulary-quiz";
import type { MobileVocabularyItem, MobileVocabularyResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { useMandarioAudio } from "@/audio/useMandarioAudio";
import { bookmarkInFlight, bookmarkKey, type BookmarkIntent, updateSavedWord, useStudioBookmarks } from "@/features/vocabulary/savedWords";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

import { VocabularyDeck, DECK_PAGE_SIZE } from "@/features/vocabulary/VocabularyDeck";
import { VocabularyFilters } from "@/features/vocabulary/VocabularyFilters";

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
  const tabInsets = useTabScrollInsets();
  const { width } = useWindowDimensions();
  const { left = 0, right = 0 } = useSafeAreaInsets();
  const phone = width <= 640;
  const gutters = { paddingLeft: Math.max(SPACING.xl, left), paddingRight: Math.max(SPACING.xl, right) };
  // Expand the gesture host too, so the exposed side cards accept edge taps.
  const inset = { marginLeft: gutters.paddingLeft - left, marginRight: gutters.paddingRight - right };
  const bleed = phone && { marginLeft: -inset.marginLeft, marginRight: -inset.marginRight };
  const queryClient = useQueryClient();
  const { getToken, isSignedIn, userId } = useMandarioAuth();
  const { play, prepare } = useMandarioAudio();
  const [scope, setScope] = useState(initialScope);
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const dueOnly = filter === "due";
  const reducedMotion = useReducedMotion();
  const [query, setQuery] = useState("");
  const [quiz, setQuiz] = useState(false);
  const [round, setRound] = useState(0);
  const [answer, setAnswer] = useState<Answer>();
  const pendingChoice = useRef<Answer | undefined>(undefined);
  const [browsePage, setBrowsePage] = useState(0);
  const scroll = useRef<ScrollView>(null);
  const cardTop = useRef(0);
  const [showPinyin, setShowPinyin] = useState(true);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const toggleFlip = useCallback(() => {
    setRevealed(previous => !previous);
    void Haptics.selectionAsync().catch(() => {});
  }, []);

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

  const { words, busy: pendingWords } = useStudioBookmarks(data?.savedWords);
  const savedSet = useMemo(() => new Set(words.map(w => w.hanzi)), [words]);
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
  const activeIndex = index % Math.max(items.length, 1);
  const current = items[activeIndex];
  const clip = isSignedIn && !quiz && !isLoading && !isError && !data?.previewMode
    ? current?.audioUrl : undefined;
  useFocusEffect(useCallback(() => {
    if (clip) return prepare(clip);
  }, [clip, prepare]));
  useEffect(() => { setBrowsePage(Math.floor(activeIndex / DECK_PAGE_SIZE)); }, [activeIndex]);
  const prompt = answer?.prompt ?? current;
  const isSaved = !!current && savedSet.has(current.hanzi);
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
  // Browsing is local. A pending receipt or storage recovery must only lock writes.
  const navigationRevision = useRef(0);
  const [bookmarkError, setBookmarkError] = useState("");
  const bookmark = useMutation({
    mutationKey: bookmarkKey,
    networkMode: "always",
    onError: (error, { word }) => {
      setBookmarkError(word.hanzi + ": " + (/word bank/i.test(error.message)
        ? error.message : "Couldn’t confirm the bookmark. Try again."));
    },
    mutationFn: async ({ word, remove }: BookmarkIntent) => {
      if (!isSignedIn) throw new Error("Sign in to save words.");
      const controller = new AbortController();
      let timeout: ReturnType<typeof setTimeout> | undefined;
      const deadline = new Promise<never>((_, reject) => {
        timeout = setTimeout(() => {
          controller.abort();
          reject(new Error("Bookmark timed out"));
        }, 15000);
      });
      try {
        // A token arriving after the deadline must not start a late write.
        const token = await Promise.race([getToken(), deadline]);
        await updateSavedWord(queryClient, async <T,>(path: string, options?: Parameters<typeof apiFetch>[1]) => {
          try {
            return await Promise.race([apiFetch<T>(path, { ...options, signal: controller.signal }), deadline]);
          } catch (error) {
            // A lost response doesn't tell us whether the server committed.
            for (const key of ["mobile-vocabulary", "mobile-word-bank"]) {
              void queryClient.invalidateQueries({ queryKey: [key] });
            }
            throw error;
          }
        }, token, remove ? "remove" : "save", word);
      } finally {
        clearTimeout(timeout);
      }
    },
  });
  const bookmarkPending = !!current && pendingWords.has(current.hanzi);
  const bookmarkDisabled = !isSignedIn || bookmarkPending;
  const singleCard = items.length < 2;
  const blocked = !storageReady || saving || !!uncertain;
  const resetFlip = useCallback(() => {
    setRevealed(false);
  }, []);

  function resetStudy() {
    setIndex(0);
    setAnswer(undefined);
    pendingChoice.current = undefined;
    resetFlip();
    setMessage("");
    setBrowsePage(0);
  }
  function changeScope(next: string) {
    setScope(next);
    setQuery("");
    resetStudy();
  }
  const move = useCallback((direction: number) => {
    if (singleCard) return;
    navigationRevision.current++;
    resetFlip();
    setIndex(previous => (previous + items.length + direction) % items.length);
    void Haptics.selectionAsync().catch(() => {});
  }, [items.length, resetFlip, singleCard]);

  const refreshProgress = async () => {
    for (const key of ["mobile-quick-review", "mobile-vocab-progress", "mobile-profile", "mobile-bootstrap"]) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
    await queryClient.invalidateQueries({ queryKey: ["mobile-vocabulary"] });
  };
  const submitRating = async (rating: Rating, token: string, revision: number) => {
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
    } else if (revision === navigationRevision.current && current?.id === rating.vocabularyId) {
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
    const revision = navigationRevision.current;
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
      await submitRating(rating, token, revision);
    } catch {
      setMessage("Couldn’t confirm your answer. Please try again.");
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  const retryRating = async () => {
    if (!uncertain || busy.current) return;
    const revision = navigationRevision.current;
    busy.current = true;
    setSaving(true);
    try {
      const token = await getToken();
      if (!token) throw Error("Sign in required");
      await submitRating(uncertain, token, revision);
    } catch {
      setMessage("Couldn’t confirm your answer. Please try again.");
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <StudyPainting page="vocabulary" />
      <StatusBar style="dark" />
      <FixedStudyHeader title="Vocabulary Studio" titleSize={34} />
      <ScrollView
        ref={scroll}
        {...tabInsets}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, gutters]}
        showsVerticalScrollIndicator={false}
      >
        <VocabularyFilters
          scope={scope} decks={data?.decks} filter={filter} savedDue={savedDue}
          signedIn={!!isSignedIn} blocked={blocked} reduced={reducedMotion}
          query={query} quiz={quiz} showPinyin={showPinyin}
          onScope={changeScope}
          onSearch={value => { setQuery(value); resetStudy(); }}
          onPinyin={() => setShowPinyin(value => !value)}
          onFilter={value => { setFilter(value); resetStudy(); }}
          onMode={value => { setQuiz(value); resetStudy(); }}
        />

        {!isSignedIn && <Text style={styles.muted}>Sign in to save your answers and see due cards.</Text>}
        {saving ? <Text accessibilityLiveRegion="polite" style={styles.muted}>{uncertain ? "Checking progress…" : "Saving your answer…"}</Text>
          : !!message && <Text accessibilityLiveRegion="polite" style={styles.muted}>{message}</Text>}
        {uncertain && !saving && <Pressable accessibilityRole="button" onPress={retryRating}>
          <Text style={styles.muted}>Retry saving your last answer</Text>
        </Pressable>}
        {!storageReady && !!message && <Pressable accessibilityRole="button" onPress={() => retryStorageRead(value => value + 1)}><Text style={styles.muted}>Retry loading saved answers</Text></Pressable>}
        {!!bookmarkError && <Text accessibilityLiveRegion="polite" style={styles.muted}>
          {bookmarkError}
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
          <View style={[styles.deckWrap, bleed]} onLayout={event => { cardTop.current = event.nativeEvent.layout.y; }}>
            <View style={!phone && styles.study}>
              <VocabularyFlashcardCarousel edgeWidth={phone ? width - left - right : undefined} items={items} activeIndex={activeIndex} showPinyin={showPinyin}
                revealed={revealed} reduced={reducedMotion} onMove={move} onFlip={toggleFlip} />
              <View style={[styles.toolbar, phone && styles.study, phone && styles.phoneToolbar, phone && inset]}>
                <View style={styles.nav}>
                  <Pressable accessibilityRole="button" accessibilityLabel="Previous flashcard"
                    accessibilityState={{ disabled: singleCard }}
                    style={({ pressed }) => [styles.navButton, (singleCard || pressed) && styles.pressed]}
                    disabled={singleCard} onPress={() => move(-1)}>
                    <ArrowLeft color={PAPER_THEME.ink} size={17} />
                  </Pressable>
                  <Text style={styles.navCount} accessibilityLiveRegion="polite">
                    Card {(index % items.length) + 1} / {items.length} · {vocabularyMasteryLabel(current.progress?.masteryLevel)}
                  </Text>
                  <Pressable accessibilityRole="button" accessibilityLabel="Next flashcard"
                    accessibilityState={{ disabled: singleCard }}
                    style={({ pressed }) => [styles.navButton, (singleCard || pressed) && styles.pressed]}
                    disabled={singleCard} onPress={() => move(1)}>
                    <ArrowRight color={PAPER_THEME.ink} size={17} />
                  </Pressable>
                </View>
                <View style={styles.actions}>
                  <Pressable accessibilityRole="button" accessibilityLabel={"Hear " + current.hanzi}
                    style={({ pressed }) => [styles.tool, pressed && styles.pressed]}
                    onPress={() => play({ url: current.audioUrl, text: current.hanzi })}>
                    <Volume2 color={PAPER_THEME.ink} size={15} />
                    <Text style={styles.toolText}>Listen</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={revealed ? "Hide meaning" : "Reveal meaning"}
                    accessibilityState={{ expanded: revealed }} onPress={toggleFlip}
                    style={({ pressed }) => [styles.tool, revealed ? styles.hide : styles.reveal, pressed && styles.pressed]}>
                    <RotateCw color={revealed ? "#244534" : "#fff"} size={15} />
                    <Text style={[styles.toolText, { color: revealed ? "#244534" : "#fff" }]}>{revealed ? "Hide" : "Reveal"}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button"
                    style={({ pressed }) => [styles.tool, isSaved && styles.saved, (bookmarkDisabled || pressed) && styles.pressed]}
                    accessibilityState={{ selected: isSaved, disabled: bookmarkDisabled, busy: bookmarkPending }}
                    disabled={bookmarkDisabled}
                    accessibilityLabel={(isSaved ? "Remove " : "Save ") + current.hanzi}
                    onPress={() => {
                      if (bookmarkDisabled || bookmarkInFlight(queryClient, current.hanzi)) return;
                      setBookmarkError("");
                      bookmark.mutate({
                        word: { hanzi: current.hanzi, pinyin: current.pinyin, meaning: current.english },
                        remove: isSaved,
                      });
                    }}>
                    <Bookmark color={PAPER_THEME.ink} fill={isSaved ? PAPER_THEME.ink : "transparent"} size={15} />
                    <Text style={styles.toolText}>{isSaved ? "Saved" : "Save"}</Text>
                  </Pressable>
                </View>
              </View>
            </View>
            <View style={[styles.deckWrap, phone && inset]}>
              <View style={styles.actionRow}>
                <Pressable
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.secondaryBtn, (pressed || blocked) && styles.pressed]}
                  disabled={blocked}
                  onPress={() => handleRate(false)}
                >
                  <Text style={styles.secondaryBtnText}>Still learning</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.primaryBtn, (pressed || blocked) && styles.pressed]}
                  disabled={blocked}
                  onPress={() => handleRate(true)}
                >
                  <Text style={styles.primaryBtnText}>Got it</Text>
                </Pressable>
              </View>
              <VocabularyDeck items={items} activeIndex={activeIndex} page={browsePage} onPage={setBrowsePage}
                showPinyin={showPinyin} onSelect={next => {
                  navigationRevision.current++;
                  resetFlip();
                  setIndex(next);
                  scroll.current?.scrollTo({ y: Math.max(0, cardTop.current - SPACING.sm), animated: !reducedMotion });
                }} />
            </View>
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
        <View style={styles.tools}>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [styles.toolLink, pressed && styles.pressed]}
            onPress={() => router.push("/vocabulary/word-bank")}
          >
            <Text style={styles.toolLinkText}>Word Bank</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [styles.toolLink, pressed && styles.pressed]}
            onPress={() => router.push(scope ? `/vocabulary/progress?${scope}` : "/vocabulary/progress")}
          >
            <Text style={styles.toolLinkText}>Progress</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [styles.toolLink, pressed && styles.pressed]}
            onPress={() => router.push("/quizzes")}
          >
            <Text style={styles.toolLinkText}>Quizzes</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: { paddingTop: SPACING.xs, paddingBottom: SPACING.xxxl, gap: SPACING.md },
  kicker: {
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    letterSpacing: 1.6,
    color: PAPER_THEME.vermilion[600],
  },
  tools: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-around", gap: SPACING.sm },
  toolLink: { minHeight: 44, justifyContent: "center", paddingHorizontal: SPACING.sm },
  toolLinkText: { fontFamily: FONTS.outfitSemiBold, fontSize: 14, color: PAPER_THEME.vermilion[600] },
  pressed: { opacity: 0.65 },
  muted: { fontFamily: FONTS.outfit, fontSize: 14, color: PAPER_THEME.muted },
  study: { borderWidth: 1, borderRadius: 18, borderColor: "#d6d2c7", backgroundColor: "#fffdfa" },
  phoneToolbar: { borderTopWidth: 0, borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  toolbar: { padding: SPACING.sm, gap: 6 },
  nav: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 3 },
  navCount: { minWidth: 112, flexShrink: 1, textAlign: "center", fontSize: 12, color: "#52525b", fontFamily: FONTS.outfitBold },
  navButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: RADII.pill,
    backgroundColor: "#fff", borderWidth: 1, borderColor: "#e4e4e7" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  tool: { minHeight: 44, flexGrow: 1, flexBasis: 80, flexDirection: "row", alignItems: "center", justifyContent: "center",
    paddingVertical: SPACING.sm, paddingHorizontal: SPACING.xs, gap: 6, borderRadius: RADII.pill,
    borderWidth: 1, borderColor: "#e4e4e7", backgroundColor: "#fff" },
  toolText: { color: PAPER_THEME.ink, fontSize: 13, fontFamily: FONTS.outfitBold, flexShrink: 1 },
  reveal: { backgroundColor: "#195340", borderColor: "#195340" },
  hide: { backgroundColor: "#e3eee5", borderColor: "#e3eee5" },
  saved: { backgroundColor: "#f0fdfa", borderColor: "#0f766e" },
  quiz: { padding: SPACING.xl, gap: SPACING.md, backgroundColor: PAPER_THEME.cardSolid, borderRadius: RADII.xl },
  quizPrompt: { fontSize: 40, color: PAPER_THEME.ink, fontWeight: "600" },
  option: { flexDirection: "row", justifyContent: "space-between", gap: SPACING.md,
    borderWidth: 1, borderColor: PAPER_THEME.border, padding: SPACING.lg, borderRadius: RADII.lg, minHeight: 48 },
  correct: { borderColor: PAPER_THEME.jade[500], backgroundColor: PAPER_THEME.jade[50] },
  incorrect: { borderColor: PAPER_THEME.vermilion[500], backgroundColor: PAPER_THEME.vermilion[50] },
  deckWrap: { gap: SPACING.md },
  pinyin: { fontFamily: FONTS.monoMedium, fontSize: 18, color: PAPER_THEME.vermilion[600], marginBottom: SPACING.md },
  english: { flexShrink: 1, fontFamily: FONTS.outfitSemiBold, fontSize: 18, color: PAPER_THEME.ink, textAlign: "center" },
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
