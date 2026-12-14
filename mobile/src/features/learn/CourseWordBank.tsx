import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import React, { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pause, Play, Volume2, X } from "lucide-react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { checkPinyinTyping, detectPinyinTone, mandarinToneColors, splitConcatenatedPinyinToken, splitPinyinTokens } from "../../../../lib/pinyin-typing";
import { apiFetch } from "@/api/client";
import type { MobileVocabularyResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { LaoshiMessage } from "@/components/LaoshiMessage";
import { useLessonPlayback } from "@/features/learn/useLessonPlayback";
import { updateSavedWord, useStudioBookmarks } from "@/features/vocabulary/savedWords";
import { FONTS } from "@/theme/tokens";

type Word = MobileVocabularyResponse["savedWords"][number];
type Props = { trackId?: string; onPageChange?: () => void };
const pageSize = 10;
const bankRoute = "/vocabulary/word-bank";

function renderPinyin(value: string) {
  return <Text style={s.pinyin}>{splitPinyinTokens(value).flatMap(token =>
    token.tone ? splitConcatenatedPinyinToken(token.text) : [token.text]
  ).map((part, i) => <Text key={i} style={{ color: mandarinToneColors[detectPinyinTone(part)] }}>{part}</Text>)}</Text>;
}

function WordAudio({ text, trackId, drill }: { text: string; trackId: string; drill?: boolean }) {
  const { getToken } = useMandarioAuth();
  // Share the lesson's cancellable recording lookup, native player and speech fallback.
  const { start, cancel, phaseFor } = useLessonPlayback(trackId, getToken, text);
  const [count, setCount] = useState(0);
  const [rate, setRate] = useState<0.8 | 1>(1);
  const prompt = { text };
  const phase = phaseFor(prompt);
  const busy = phase === "loading" || phase === "playing";
  const label = phase === "loading" ? "Cancel loading" : phase === "playing" ? "Pause Audio"
    : phase === "failed" ? "Retry audio" : drill ? "Hear pronunciation" : `Hear “${text}”`;
  return (
    <View style={[s.row, s.audio]}>
      <Pressable accessibilityRole="button" style={[s.action, s.play]}
        onPress={() => busy ? cancel(prompt) : void start(prompt, rate, () => setCount(n => n + 1))}>
        {busy ? <Pause color="#fff" size={15} /> : <Play color="#fff" size={15} />}
        <Text style={s.white}>{label}</Text>
      </Pressable>
      <View style={s.row}>
        <Volume2 size={14} color="#52525b" />
        <Text style={s.meta}>Played {count} {count === 1 ? "time" : "times"}</Text>
      </View>
      <View style={s.row}>
        <Text style={s.meta}>Speed:</Text>
        {([0.8, 1] as const).map(value => (
          <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: value === rate }}
            style={[s.speed, value === rate && s.selectedSpeed]} onPress={() => setRate(value)}>
            <Text style={value === rate ? s.white : s.label}>{value}x</Text>
          </Pressable>
        ))}
      </View>
      {phase === "failed" && <Text accessibilityLiveRegion="polite" style={s.meta}>Audio couldn’t load. Try again.</Text>}
    </View>
  );
}

function FlipCard({ word, flipped, frontPinyin, toggle, remove, removing, wide }: {
  word: Word; flipped: boolean; frontPinyin: boolean;
  toggle: () => void; remove: () => void; removing: boolean; wide: boolean;
}) {
  const reduced = useReducedMotion();
  const angle = useSharedValue(flipped ? 180 : 0);
  useEffect(() => {
    if (!reduced) angle.value = withTiming(flipped ? 180 : 0, { duration: 280 });
  }, [angle, flipped, reduced]);
  const front = useAnimatedStyle(() => ({
    opacity: angle.value < 90 ? 1 : 0,
    transform: [{ perspective: 1100 }, { rotateY: `${angle.value}deg` }],
  }));
  const back = useAnimatedStyle(() => ({
    opacity: angle.value < 90 ? 0 : 1,
    transform: [{ perspective: 1100 }, { rotateY: `${angle.value - 180}deg` }],
  }));
  const reading = flipped || frontPinyin ? `, ${word.pinyin}` : "";
  return (
    <View style={wide && s.slot}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: flipped }}
        accessibilityLabel={`${word.hanzi}${reading}, ${flipped ? word.meaning + ", hide answer" : "reveal answer"}`}
        onPress={toggle}>
        {(!reduced || !flipped) && (
          <Animated.View style={[s.face, flipped && s.hidden, !reduced && front]}
            accessibilityElementsHidden={flipped} importantForAccessibility={flipped ? "no-hide-descendants" : "auto"}>
            <Text style={s.hanzi}>{word.hanzi}</Text>
            {frontPinyin && renderPinyin(word.pinyin)}
            <Text style={s.meta}>Tap to turn ↻</Text>
          </Animated.View>
        )}
        {(!reduced || flipped) && (
          <Animated.View style={[s.face, s.answer, !flipped && s.hidden, !reduced && back]}
            accessibilityElementsHidden={!flipped} importantForAccessibility={!flipped ? "no-hide-descendants" : "auto"}>
            <Text style={s.hanzi}>{word.hanzi}</Text>
            {renderPinyin(word.pinyin)}
            <Text style={s.meaning}>{word.meaning}</Text>
          </Animated.View>
        )}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${word.hanzi} from word bank`}
        disabled={removing} onPress={remove} style={s.remove}>
        <View style={s.close}><X size={15} color="#665e50" /></View>
      </Pressable>
    </View>
  );
}

function deckTransition(opening: boolean) {
  return () => {
    "worklet";
    return {
      initialValues: { opacity: opening ? 0 : 1, transform: [{ scale: opening ? 0.88 : 1 }] },
      animations: {
        opacity: withTiming(opening ? 1 : 0, { duration: 480 }),
        transform: [{ scale: withTiming(opening ? 1 : 0.88, { duration: 480 }) }],
      },
    };
  };
}
const grow = deckTransition(true);
const shrink = deckTransition(false);

function Deck({ words, pendingWords, trackId, onPageChange }: { words: Word[]; pendingWords: Set<string>; trackId: string; onPageChange?: () => void }) {
  const reduced = useReducedMotion();
  const { width, fontScale = 1 } = useWindowDimensions();
  const wide = width > 650 && fontScale <= 1.2;
  const { getToken } = useMandarioAuth();
  const client = useQueryClient();
  const removing = useRef(false);
  const removal = useMutation({
    mutationFn: async (word: Word) => updateSavedWord(client, apiFetch, await getToken(), "remove", word),
    onSettled: () => { removing.current = false; },
  });
  const [visibility, setVisibility] = useState<"initial" | "closed" | "open">("initial");
  const expanded = visibility !== "closed";
  const [drill, setDrill] = useState(false);
  const [frontPinyin, setFrontPinyin] = useState(false);
  const [flipped, setFlipped] = useState(new Set<string>());
  const [selected, setSelected] = useState("");
  const [page, setPage] = useState(1);
  const pages = Math.ceil(words.length / pageSize);
  const current = Math.min(page, pages);
  const visible = words.slice((current - 1) * pageSize, current * pageSize);
  const audioWord = visible.find(w => w.hanzi === selected) ?? visible[0];
  const allFlipped = words.every(word => flipped.has(word.hanzi));
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [checked, setChecked] = useState<string>();
  const active = words[index];
  const feedback = active && checked === active.hanzi ? checkPinyinTyping(typed, active.pinyin) : null;

  // Removing a word on the full bank screen can change this cached deck
  // while it is offscreen. Don't count a shortened list as a finished drill.
  useEffect(() => {
    setIndex(0);
    setTyped("");
    setChecked(undefined);
  }, [words]);

  function advance(i: number) {
    setIndex(i);
    setTyped("");
    setChecked(undefined);
  }
  function turnPage(next: number) {
    setPage(next);
    setSelected("");
    onPageChange?.();
  }
  function remove(word: Word) {
    if (removing.current) return;
    removing.current = true;
    removal.mutate(word);
  }
  function toggle(word: Word) {
    setSelected(word.hanzi);
    setFlipped(previous => {
      const next = new Set(previous);
      if (next.has(word.hanzi)) next.delete(word.hanzi);
      else next.add(word.hanzi);
      return next;
    });
  }

  return <>
    <View style={s.between}>
      <View style={s.heading}>
        <Text style={s.eyebrow}>PERSONAL REVIEW DECK · SYNCED</Text>
        <Text style={s.title} accessibilityRole="header">★ My Word Bank · {words.length} saved {words.length === 1 ? "word" : "words"}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} style={s.control}
        onPress={() => setVisibility(expanded ? "closed" : "open")}>
        <Text style={s.label}>{expanded ? "Hide deck" : "Open deck"}</Text>
      </Pressable>
    </View>
    {removal.isPending && <Text style={s.meta}>Removing word…</Text>}
    {removal.isError && <Text accessibilityLiveRegion="polite" style={s.meta}>Couldn’t confirm the removal. Try again.</Text>}
    {expanded && (
      <Animated.View style={s.body} entering={!reduced && visibility === "open" ? grow : undefined}
        exiting={reduced ? undefined : shrink}>
        <View style={s.controls}>
          <View style={s.tabs} accessibilityRole="tablist" accessibilityLabel="Word bank study mode">
            <Pressable accessibilityRole="tab" accessibilityState={{ selected: !drill }}
              onPress={() => setDrill(false)} style={[s.tab, !drill && s.active]}>
              <Text style={drill ? s.label : s.white}>Flip cards ({words.length})</Text>
            </Pressable>
            <Pressable accessibilityRole="tab" accessibilityState={{ selected: drill }}
              onPress={() => { setDrill(true); advance(0); }} style={[s.tab, drill && s.active]}>
              <Text style={drill ? s.white : s.label}>Type Pinyin drill</Text>
            </Pressable>
          </View>
          {!drill && (
            <View style={s.row}>
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: frontPinyin }}
                onPress={() => setFrontPinyin(value => !value)} style={[s.control, frontPinyin && s.active]}>
                <Text style={frontPinyin ? s.white : s.label}>{frontPinyin ? "☑" : "☐"} Pinyin on front</Text>
              </Pressable>
              <Pressable accessibilityRole="button" style={s.control}
                onPress={() => setFlipped(new Set(allFlipped ? [] : words.map(w => w.hanzi)))}>
                <Text style={s.label}>{allFlipped ? "Turn all back" : "Reveal all"}</Text>
              </Pressable>
            </View>
          )}
        </View>
        {!drill ? (
          <>
            <View style={wide ? s.grid : s.cards}>
              {visible.map(word => <FlipCard key={word.hanzi} wide={wide} word={word} flipped={flipped.has(word.hanzi)}
                frontPinyin={frontPinyin} toggle={() => toggle(word)}
                removing={removal.isPending || pendingWords.has(word.hanzi)} remove={() => remove(word)} />)}
            </View>
            {pages > 1 && (
              <View style={s.between} accessibilityLabel="Word bank pages">
                <Pressable accessibilityRole="button" disabled={current === 1} onPress={() => turnPage(current - 1)}
                  style={[s.control, current === 1 && s.dim]}><Text style={s.label}>← Prev</Text></Pressable>
                <Text style={s.meta}>Page {current} of {pages}</Text>
                <Pressable accessibilityRole="button" disabled={current === pages} onPress={() => turnPage(current + 1)}
                  style={[s.control, current === pages && s.dim]}><Text style={s.label}>Next →</Text></Pressable>
              </View>
            )}
            <WordAudio trackId={trackId} text={audioWord.hanzi} />
          </>
        ) : !active ? (
          <>
            <Text accessibilityRole="header" style={s.title}>✦ Word bank drill complete!</Text>
            <Text style={s.copy}>You actively recalled all {words.length} saved words from memory.</Text>
            <Pressable accessibilityRole="button" style={s.action} onPress={() => advance(0)}>
              <Text style={s.white}>Drill saved words again</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={s.meta}>Saved word {index + 1} / {words.length}</Text>
            <Text style={s.copy}>Type tone numbers (e.g. ni3 hao3) or plain pinyin</Text>
            <View style={s.prompt}>
              <Text style={[s.hanzi, s.drillHanzi]}>{active.hanzi}</Text>
              <Text style={s.meaning}>{active.meaning}</Text>
            </View>
            <WordAudio drill trackId={trackId} text={active.hanzi} />
            <TextInput style={s.input} autoCapitalize="none" autoCorrect={false} autoComplete="off" spellCheck={false}
              accessibilityLabel={`Type the pinyin for ${active.hanzi}`} placeholder="Type pinyin (e.g. ni3 hao3)…"
              placeholderTextColor="#665e50" value={typed} returnKeyType="done"
              onChangeText={value => { setTyped(value); setChecked(undefined); }}
              onSubmitEditing={() => { if (typed.trim()) setChecked(active.hanzi); }} />
            <Pressable accessibilityRole="button" style={[s.action, !typed.trim() && s.dim]}
              disabled={!typed.trim()} onPress={() => setChecked(active.hanzi)}>
              <Text style={s.white}>Check</Text>
            </Pressable>
            {feedback && <Text style={s.copy} accessibilityLiveRegion="polite">
              {feedback.ok
                ? feedback.exactTones ? "✦ Exact tones! Target: " : "✦ Right syllables! Try adding tone numbers next time. Target: "
                : "Not quite — listen again or check the tone marks. Answer: "}
              {renderPinyin(active.pinyin)}
            </Text>}
            {feedback?.ok && (
              <Pressable accessibilityRole="button" style={s.action} onPress={() => advance(index + 1)}>
                <Text style={s.white}>{index + 1 === words.length ? "Finish drill →" : "Next saved word →"}</Text>
              </Pressable>
            )}
          </>
        )}
      </Animated.View>
    )}
  </>;
}

export function CourseWordBank({ trackId = "hsk-1", onPageChange }: Props) {
  const router = useRouter();
  const { getToken, isLoaded, isSignedIn, isConfigured, userId } = useMandarioAuth();
  const signedIn = isLoaded !== false && isSignedIn && !!userId;
  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["mobile-word-bank"], // AccountQueries scopes this shared collection to the current user.
    enabled: signedIn,
    refetchOnMount: "always",
    queryFn: async ({ signal }) => {
      const token = await getToken();
      if (!token) throw new Error("Sign in again to load your saved words.");
      const response = await apiFetch<MobileVocabularyResponse>("/api/mobile/vocabulary?bank=1", { token, signal });
      if (!Array.isArray(response?.savedWords)) throw new Error("Word Bank unavailable");
      return response;
    },
  });
  const { words: savedWords, busy: pendingWords } = useStudioBookmarks(data?.savedWords);
  const words = signedIn && !isError && data && !data.previewMode ? savedWords : undefined;
  return (
    <View style={s.section}>
      {signedIn && <Pressable accessibilityRole="link" style={s.link} onPress={() => router.push(bankRoute)}>
        <Text style={s.linkText}>View all saved words →</Text>
      </Pressable>}
      <View style={[s.deck, words?.length === 0 && s.empty]}>
        {words?.length ? <Deck key={userId} words={words} pendingWords={pendingWords} trackId={trackId} onPageChange={onPageChange} /> : (
          <>
            <View>
              <Text style={s.eyebrow}>PERSONAL REVIEW DECK</Text>
              <Text accessibilityRole="header" style={s.title}>★ My Word Bank{words ? " · 0 saved words" : ""}</Text>
            </View>
            {isLoaded === false || isLoading ? <ScreenSkeleton label="Loading your saved words" variant="summary" />
              : !signedIn ? isConfigured ? (
                <Pressable accessibilityRole="link" style={s.link}
                  onPress={() => router.push({ pathname: "/(auth)/sign-in", params: { returnTo: bankRoute } })}>
                  <Text style={s.linkText}>Sign in to view your saved words →</Text>
                </Pressable>
              ) : <Text style={s.copy}>Sign-in is unavailable in this preview.</Text>
                : !words ? <Pressable accessibilityRole="button" style={s.link} disabled={isFetching} onPress={() => void refetch()}>
                  <Text style={s.linkText}>Couldn’t load your saved words. Try again</Text>
                </Pressable> : (
                  <LaoshiMessage message="Save words from lesson cards, Listening Lab, or Vocabulary Studio to review them here." />
                )}
          </>
        )}
      </View>
    </View>
  );
}

const ink = "#28261f", teal = "#175a67", border = "#cdbfa9", paper = "#fffcf5";
const s = StyleSheet.create({
  section: { alignSelf: "stretch", gap: 12 },
  link: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  linkText: { fontFamily: FONTS.archivoBold, fontSize: 15, color: ink, textDecorationLine: "underline" },
  deck: {
    paddingVertical: 18, paddingHorizontal: 16, gap: 16, backgroundColor: paper,
    borderWidth: 1, borderColor: border, borderLeftWidth: 5, borderLeftColor: teal,
    borderRadius: 20, borderTopLeftRadius: 6, borderBottomLeftRadius: 6,
    boxShadow: "3px 4px 0 rgba(79,57,36,0.09)",
  },
  empty: { borderLeftColor: "#b88950", backgroundColor: "#faf5e9" },
  heading: { maxWidth: "100%" },
  eyebrow: { fontFamily: FONTS.archivoBold, color: ink, fontSize: 11, lineHeight: 16, letterSpacing: 2 },
  title: { color: ink, fontFamily: "Georgia", fontSize: 22, lineHeight: 28, marginTop: 4 },
  copy: { fontFamily: FONTS.archivo, color: ink, fontSize: 15, lineHeight: 22 },
  meta: { fontFamily: FONTS.archivoSemiBold, color: "#665e50", fontSize: 12 },
  label: { fontFamily: FONTS.archivoSemiBold, fontSize: 13, textAlign: "center", color: "#514a41", flexShrink: 1 },
  white: { fontFamily: FONTS.archivoBold, fontSize: 13, textAlign: "center", color: "#fff", flexShrink: 1 },
  row: { flexDirection: "row", gap: 8, flexWrap: "wrap", alignItems: "center" },
  between: { flexDirection: "row", gap: 10, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" },
  body: { gap: 16, transformOrigin: "top center" },
  controls: { paddingVertical: 14, borderTopWidth: 1, borderBottomWidth: 1, borderColor: "#e6ddce", gap: 12 },
  tabs: { flexDirection: "row", gap: 4, padding: 4, borderRadius: 12, backgroundColor: "#f1ebdf", borderColor: "#d5cbb9", borderWidth: 1 },
  tab: { flex: 1, minHeight: 44, justifyContent: "center", alignItems: "center", padding: 5, borderRadius: 8 },
  active: { backgroundColor: teal, borderColor: teal },
  control: { maxWidth: "100%", minHeight: 44, padding: 10, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: paper, borderWidth: 1, borderColor: "#d5cbb9" },
  dim: { opacity: 0.45 },
  cards: { gap: 14 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  slot: { flexGrow: 1, flexBasis: 175 },
  face: {
    minHeight: 190, paddingTop: 44, paddingHorizontal: 20, paddingBottom: 24, gap: 10, alignItems: "center", justifyContent: "center",
    borderRadius: 16, borderTopLeftRadius: 5, borderBottomLeftRadius: 5,
    borderWidth: 1, borderColor: border, borderLeftWidth: 3, borderLeftColor: teal, backgroundColor: "#fbf7ec",
    backfaceVisibility: "hidden",
  },
  hidden: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  answer: { backgroundColor: "#f6dfac", borderColor: ink, borderLeftColor: ink },
  hanzi: { textAlign: "center", color: ink, fontSize: 35 },
  drillHanzi: { fontSize: 46, fontWeight: "700" },
  pinyin: { textAlign: "center", fontSize: 16, fontFamily: FONTS.archivoSemiBold },
  meaning: { textAlign: "center", fontSize: 16, color: ink, fontFamily: FONTS.archivoSemiBold },
  remove: { position: "absolute", top: 0, right: 0, width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  close: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: paper, borderWidth: 1, borderColor: "#d5cbb9" },
  audio: { backgroundColor: "#fdf5f1", borderRadius: 16, borderWidth: 1, borderColor: "#f7cbc4", gap: 12, padding: 12, justifyContent: "space-between" },
  speed: { minWidth: 44, minHeight: 44, padding: 5, alignItems: "center", justifyContent: "center", borderRadius: 22, backgroundColor: "#fff" },
  selectedSpeed: { backgroundColor: "#18181b" },
  action: { minHeight: 44, alignItems: "center", justifyContent: "center", backgroundColor: teal, padding: 12, borderRadius: 24 },
  play: { backgroundColor: "#c83e2b", maxWidth: "100%", flexDirection: "row", gap: 6, paddingHorizontal: 16 },
  prompt: { alignItems: "center", paddingVertical: 26, paddingHorizontal: 18, gap: 8, backgroundColor: "#faf5e9", borderColor: "#d5cbb9", borderWidth: 1, borderRadius: 18 },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: ink, color: ink, backgroundColor: "#fffaf0", fontSize: 16, padding: 12 },
});
