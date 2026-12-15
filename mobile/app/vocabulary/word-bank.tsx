import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { checkPinyinTyping, splitPinyinTokens } from "../../../lib/pinyin-typing";
import { StatusBar } from "expo-status-bar";
import { Image } from "expo-image";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2, Volume2 } from "lucide-react-native";
import { apiFetch, assetUrl } from "@/api/client";
import type { MobileVocabularyResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { useMandarioAudio } from "@/audio/useMandarioAudio";
import { StudioHeader } from "@/components/StudioHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { updateSavedWord, useStudioBookmarks } from "@/features/vocabulary/savedWords";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

type Word = MobileVocabularyResponse["savedWords"][number];
type Mode = "List" | "Flip cards" | "Type Pinyin";
const modes: Mode[] = ["List", "Flip cards", "Type Pinyin"];
const normalize = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
const tones = ["", "#b63c30", "#93600d", "#176a4b", "#3958a6", "#675948"];

function Pinyin({ text }: {text: string}) {
  return <Text style={styles.pinyin}>{splitPinyinTokens(text).map(({text, tone}, i) =>
    <Text key={i} style={tone && { color: tones[tone] }}>{text}</Text>)}</Text>;
}

function Drill({ words }: {words: Word[]}) {
  const { play } = useMandarioAudio("words");
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [feedback, setFeedback] = useState<ReturnType<typeof checkPinyinTyping>>();
  const active = words[index];
  function advance(to: number) {
    setIndex(to);
    setTyped("");
    setFeedback(undefined);
  }
  if (!active) return <View style={styles.practice}>
    <Text accessibilityRole="header" style={styles.heading}>Word bank drill complete!</Text>
    <Pressable accessibilityRole="button" style={styles.control} onPress={() => advance(0)}>
      <Text style={styles.body}>Drill saved words again</Text>
    </Pressable>
  </View>;
  const check = () => setFeedback(checkPinyinTyping(typed, active.pinyin));
  return <View style={styles.practice}>
    <Text style={styles.muted}>Saved word {index+1} / {words.length}</Text>
    <Text style={styles.heading}>{active.hanzi}</Text>
    <Text style={styles.body}>{active.meaning}</Text>
    <Pressable accessibilityRole="button" style={styles.control} onPress={() => play({text:active.hanzi})}>
      <Text style={styles.body}>Hear pronunciation</Text>
    </Pressable>
    <Text style={styles.muted}>Use tone numbers (ni3 hao3), tone marks or plain pinyin.</Text>
    <TextInput
      style={styles.search} autoCapitalize="none" autoCorrect={false} autoComplete="off"
      value={typed} onChangeText={value => {setTyped(value); setFeedback(undefined);}}
      accessibilityLabel={"Type pinyin for " + active.hanzi} placeholder="Type pinyin"
      returnKeyType="done" onSubmitEditing={() => { if (typed.trim()) check(); }}
    />
    <Pressable accessibilityRole="button" style={styles.control} disabled={!typed.trim()} onPress={check}>
      <Text style={styles.body}>Check</Text>
    </Pressable>
    {feedback && <>
      <Text accessibilityLiveRegion="polite" style={styles.body}>{feedback.ok
        ? feedback.exactTones ? "Exact tones!" : "Right syllables! Try adding tone numbers."
        : "Not quite. Listen again or check the tone marks."}</Text>
      <Pinyin text={active.pinyin} />
      {feedback.ok && <Pressable accessibilityRole="button" style={styles.control} onPress={() => advance(index + 1)}>
        <Text style={styles.body}>{index+1 === words.length ? "Finish drill" : "Next saved word"}</Text>
      </Pressable>}
    </>}
  </View>;
}

export default function WordBankScreen() {
  const { getToken, isSignedIn } = useMandarioAuth();
  const { play } = useMandarioAudio("words");
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [mode, setMode] = useState<Mode>("List");
  const [flipped, setFlipped] = useState<Set<string>>(new Set());
  const [frontPinyin, setFrontPinyin] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["mobile-word-bank"],
    enabled: isSignedIn,
    refetchOnMount: "always",
    queryFn: async () => {
      const token = await getToken();
      const response = await apiFetch<MobileVocabularyResponse>("/api/mobile/vocabulary?bank=1", {
        token,
      });
      if (!Array.isArray(response?.savedWords)) throw new Error("Word Bank unavailable");
      return response;
    },
  });

  const { words: savedWords, busy: pendingWords } = useStudioBookmarks(data?.savedWords);
  const words = useMemo(() => {
    const q = normalize(search);
    return savedWords.filter(
      (w) =>
        !q ||
        w.hanzi.includes(q) ||
        normalize(w.pinyin).includes(q) ||
        w.meaning.toLowerCase().includes(q),
    );
  }, [savedWords, search]);

  const allFlipped = words.every(word => flipped.has(word.hanzi));
  const removeWord = useMutation({
    mutationFn: async (word: MobileVocabularyResponse["savedWords"][number]) =>
      updateSavedWord(queryClient, apiFetch, await getToken(), "remove", word),
  });
  const available = isSignedIn && !isError && data && !data.previewMode;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <StudioHeader eyebrow="SAVED COLLECTION" title="Word Bank" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Image
            source={{ uri: assetUrl("/images/mandario/word-bank-painting.webp") }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
          <View style={styles.heroOverlay}>
            <Text style={styles.heroTitle}>{available
              ? `${savedWords.length} saved ${savedWords.length === 1 ? "word" : "words"}` : "Word Bank"}</Text>
          </View>
        </View>

        {available && savedWords.length > 0 && <View style={styles.controls}>
          {modes.map(label => <Pressable key={label} accessibilityRole="button"
            accessibilityState={{ selected: mode === label }}
            onPress={() => {setMode(label); setFlipped(new Set()); setSearch("");}}
            style={[styles.control, mode === label && styles.active]}>
            <Text style={styles.body}>{label}</Text>
          </Pressable>)}
        </View>}
        {available && mode !== "Type Pinyin" && <TextInput
          accessibilityLabel="Search saved words"
          style={styles.search}
          placeholder="Search hanzi, pinyin, or meaning…"
          placeholderTextColor={PAPER_THEME.subtle}
          value={search}
          onChangeText={setSearch}
        />}

        {available && mode === "Flip cards" && !!words.length && <View style={styles.controls}>
          <Pressable accessibilityRole="switch" accessibilityState={{checked:frontPinyin}}
            style={[styles.control,frontPinyin && styles.active]} onPress={() => setFrontPinyin(value => !value)}>
            <Text style={styles.body}>Pinyin on front</Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={styles.control}
            onPress={() => setFlipped(new Set(allFlipped ? [] : words.map(w => w.hanzi)))}>
            <Text style={styles.body}>{allFlipped ? "Turn all back" : "Reveal all"}</Text>
          </Pressable>
        </View>}

        {removeWord.isPending && <Text style={styles.muted}>Removing word…</Text>}
        {removeWord.isError && <Text accessibilityLiveRegion="polite" style={styles.muted}>Couldn’t confirm the removal. Try again.</Text>}
        {!isSignedIn ? <Text style={styles.muted}>Sign in to view your saved words.</Text>
          : isLoading ? <ScreenSkeleton variant="list" label="Loading your saved words" />
          : !available ? <Pressable accessibilityRole="button" onPress={() => void refetch()}>
            <Text style={styles.muted}>Couldn’t load your saved words. Try again</Text>
          </Pressable>
          : savedWords.length === 0 ? (
          <Text style={styles.muted}>
            Bookmark words in any lesson or flashcard deck to build your personal Word Bank.
          </Text>
        ) : mode === "Type Pinyin" ? (
          <Drill key={JSON.stringify(savedWords)} words={savedWords} />
        ) : !words.length ? <Text style={styles.muted}>No matching words. Try a different search.</Text> : (
          words.map((w) => (
            <View key={w.hanzi} style={styles.card}>
              {mode === "Flip cards" ? (
                <Pressable style={{ flex: 1, gap: 4 }} accessibilityRole="button"
                  accessibilityState={{expanded:flipped.has(w.hanzi)}}
                  accessibilityLabel={w.hanzi + (flipped.has(w.hanzi) ? ", " + w.meaning + ", hide answer" : ", reveal answer")}
                  onPress={() => setFlipped(current => {
                    const next = new Set(current);
                    if (next.has(w.hanzi)) next.delete(w.hanzi);
                    else next.add(w.hanzi);
                    return next;
                  })}>
                  <Text style={styles.hanzi}>{w.hanzi}</Text>
                  {(frontPinyin || flipped.has(w.hanzi)) && <Pinyin text={w.pinyin} />}
                  <Text style={styles.body}>{flipped.has(w.hanzi) ? w.meaning : "Tap to turn ↻"}</Text>
                </Pressable>
              ) : (
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.hanzi}>{w.hanzi}</Text>
                  <Text style={styles.pinyin}>{w.pinyin}</Text>
                  <Text style={styles.body}>{w.meaning}</Text>
                </View>
              )}
              <Pressable
                style={styles.iconBtn}
                accessibilityRole="button" accessibilityLabel={"Hear " + w.hanzi}
                onPress={() => play({ text: w.hanzi })}
              >
                <Volume2 color={PAPER_THEME.vermilion[600]} size={18} />
              </Pressable>
              <Pressable
                style={styles.iconBtn}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${w.hanzi}`}
                disabled={removeWord.isPending || pendingWords.has(w.hanzi)}
                onPress={() => removeWord.mutate(w)}
              >
                <Trash2 color={PAPER_THEME.subtle} size={18} />
              </Pressable>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: { padding: SPACING.xl, gap: SPACING.md, paddingBottom: 48 },
  hero: {
    height: 120,
    borderRadius: RADII.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
  },
  heroOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    padding: SPACING.lg,
    backgroundColor: "rgba(24,24,27,0.35)",
  },
  heroTitle: { fontFamily: FONTS.serif, fontSize: 28, color: "#fff" },
  search: {
    backgroundColor: PAPER_THEME.cardSolid,
    borderWidth: 1,
    borderColor: PAPER_THEME.borderStrong,
    borderRadius: RADII.pill,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 11,
    fontFamily: FONTS.outfit,
    fontSize: 14,
    color: PAPER_THEME.ink,
  },
  controls: { flexDirection: "row", gap: SPACING.sm, flexWrap: "wrap" },
  control: { minHeight: 44, paddingHorizontal: SPACING.md, alignItems: "center", justifyContent: "center",
    borderRadius: RADII.pill, backgroundColor: PAPER_THEME.cardSolid, borderColor: PAPER_THEME.borderStrong, borderWidth: 1 },
  active: { backgroundColor: PAPER_THEME.jade[50], borderColor: PAPER_THEME.jade[500] },
  heading: { fontSize: 28, color: PAPER_THEME.ink, fontFamily: FONTS.outfitSemiBold },
  practice: { backgroundColor: PAPER_THEME.cardSolid, borderRadius: RADII.lg, padding: SPACING.lg, gap: SPACING.md },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: PAPER_THEME.cardSolid,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
    padding: SPACING.lg,
  },
  hanzi: { fontSize: 24, fontWeight: "600", color: PAPER_THEME.ink },
  pinyin: { fontFamily: FONTS.monoMedium, fontSize: 12, color: PAPER_THEME.vermilion[600] },
  body: { fontFamily: FONTS.outfit, fontSize: 14, color: PAPER_THEME.ink },
  muted: { fontFamily: FONTS.outfit, fontSize: 14, color: PAPER_THEME.muted },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: PAPER_THEME.bg,
    alignItems: "center",
    justifyContent: "center",
  },
});
