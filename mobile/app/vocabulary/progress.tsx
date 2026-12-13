import React, { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { Image } from "expo-image";
import { useQuery } from "@tanstack/react-query";
import { apiFetch, assetUrl } from "@/api/client";
import type { MobileVocabularyItem, MobileVocabularyResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { StudioHeader } from "@/components/StudioHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

type History = Omit<MobileVocabularyResponse, "items"> & {
  items: (MobileVocabularyItem & { archived?: boolean })[];
  decks?: {number: number; title: string}[];
};

export default function VocabularyProgressScreen() {
  const router = useRouter();
  const {track, lesson, level, view} = useLocalSearchParams<{
    track?: string; level?: string; lesson?: string; view?: string;
  }>();
  const validLevel = level && /^[1-6]$/.test(level) ? level : "";
  const validLesson = lesson && /^[1-9]\d{0,2}$/.test(lesson) ? lesson : "";
  const initial = track && /^(hsk-[1-6]|elementary-1)$/.test(track)
    ? track : validLesson ? "hsk-" + (validLevel || "1") : "";
  const [scope, setScope] = useState(initial ? "track=" + initial + (validLesson ? "&lesson=" + validLesson : "")
    : validLevel ? "level=" + validLevel : "");
  const [base, lessonNumber] = scope.split("&lesson=");
  const selected = base.startsWith("track=") ? base.slice(6) : base ? "hsk-" + base.slice(6) : "";
  const [tab, setTab] = useState(view === "mastered" ? "Mastered" : view === "due" ? "Due" : "Practised");
  const [page, setPage] = useState(0);
  function chip(label: string, active: boolean, action: () => void) {
    return <Pressable key={label} accessibilityRole="button" accessibilityState={{selected: active}}
      style={[styles.chip, active && styles.selected]} onPress={() => {setPage(0); action();}}>
      <Text style={styles.label}>{label}</Text>
    </Pressable>;
  }
  const { getToken, isSignedIn } = useMandarioAuth();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["mobile-vocab-progress",scope],
    enabled: isSignedIn,
    refetchOnMount: "always",
    queryFn: async () => {
      const token = await getToken();
      const response = await apiFetch<History>("/api/mobile/vocabulary?history=1" + (scope ? "&"+scope : ""), {
        token,
      });
      if (!Array.isArray(response?.items)) throw new Error("Progress unavailable");
      return response;
    },
  });

  const items = data?.items.filter(item => item.progress != null) ?? [];
  const due = items.filter(item => !item.archived && item.progress?.nextReviewAt && Date.parse(item.progress.nextReviewAt) <= Date.now());
  const visible = tab === "Due" ? due : tab === "Mastered" ? items.filter(i => i.progress?.masteryLevel === 5) : items;
  const last = Math.max(0, Math.ceil(visible.length / 8) - 1);
  const currentPage = Math.min(page, last);
  const buckets = [0, 1, 2, 3, 4, 5].map((lvl) => ({
    level: lvl,
    label:
      lvl === 0
        ? "Still learning"
        : lvl === 5
          ? "Mastered"
          : `Stage ${lvl}`,
    count: items.filter((i) => (i.progress?.masteryLevel ?? 0) === lvl).length,
  }));

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <StudioHeader eyebrow="MASTERY OVERVIEW" title="Vocabulary Progress" />
      <ScrollView contentContainerStyle={styles.content}>
        {!isSignedIn ? <Text style={styles.label}>Sign in to view your vocabulary progress.</Text>
          : isLoading ? <ScreenSkeleton variant="dashboard" label="Loading vocabulary progress" />
          : isError || !data || data.previewMode ? <Pressable accessibilityRole="button" onPress={() => void refetch()}>
            <Text style={styles.label}>Couldn’t load vocabulary progress. Try again</Text>
          </Pressable> : <>
        <View style={styles.hero}>
          <Image
            source={{
              uri: assetUrl("/images/mandario/vocabulary-progress-cards.webp"),
            }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
          <View style={styles.heroOverlay}>
            <Text style={styles.heroTitle}>{items.length} tracked {items.length === 1 ? "word" : "words"}</Text>
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.controls}>
          {chip("All levels", !scope, () => setScope(""))}
          {[1,2,3,4,5,6].map(n => chip("HSK " + n, selected === "hsk-" + n, () => setScope("level=" + n)))}
          {chip("Elementary I", selected === "elementary-1", () => setScope("track=elementary-1"))}
        </ScrollView>
        {selected && !!data.decks?.length && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.controls}>
            {chip("All lessons", !lessonNumber, () => setScope(base))}
            {data.decks.map(d => chip("Lesson " + d.number, String(d.number) === lessonNumber,
              () => setScope("track=" + selected + "&lesson=" + d.number)))}
          </ScrollView>
        )}
        <View style={styles.card}>
          <Text style={styles.label}>{due.length} due for review</Text>
          {buckets.map((b) => {
            const pct = items.length ? Math.round((b.count / items.length) * 100) : 0;
            return (
              <View key={b.level} style={styles.row}>
                <View style={styles.rowTop}>
                  <Text style={styles.label}>{b.label}</Text>
                  <Text style={styles.count}>
                    {b.count} ({pct}%)
                  </Text>
                </View>
                <View style={styles.track}>
                  <View
                    style={[
                      styles.fill,
                      {
                        width: `${pct}%`,
                        backgroundColor:
                          b.level === 5
                            ? PAPER_THEME.jade[500]
                            : PAPER_THEME.vermilion[500],
                      },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
        <View style={styles.controls}>
          {["Practised", "Mastered", "Due"].map(v => chip(v, tab === v, () => setTab(v)))}
        </View>
        {tab === "Due" && due.length > 0 &&
          <Pressable accessibilityRole="button" style={styles.chip}
            onPress={() => router.push(`/vocabulary?${scope ? scope + "&" : ""}due=1`)}>
            <Text style={styles.label}>Review due words →</Text>
          </Pressable>}
        {!visible.length && <Text style={styles.label}>{tab === "Due" ? "No words due here."
          : tab === "Mastered" ? "Words reaching five stars will appear here." : "Practise flashcards to start tracking words."}</Text>}
        {visible.slice(currentPage*8, currentPage*8+8).map(word => (
          <View key={word.id} style={styles.card}>
            <Text style={styles.label}>{word.trackId === "elementary-1" ? "Elementary I" : "HSK " + word.hskLevel}
              {word.lessonNumber ? " · Lesson " + word.lessonNumber : ""}{word.archived ? " · Retired" : ""}</Text>
            <Text style={styles.word}>{word.hanzi}</Text>
            <Text style={styles.label}>{word.pinyin} · {word.english}</Text>
            <Text style={styles.count} accessibilityLabel={"Mastery " + word.progress!.masteryLevel + " out of 5"}>
              {"★".repeat(word.progress!.masteryLevel)}{"☆".repeat(5-word.progress!.masteryLevel)} · {word.progress!.masteryLevel}/5
            </Text>
          </View>
        ))}
        {last > 0 && <View style={styles.rowTop}>
          <Pressable style={styles.chip} accessibilityRole="button" disabled={!currentPage} onPress={() => setPage(currentPage-1)}>
            <Text style={styles.label}>Previous</Text>
          </Pressable>
          <Text style={styles.label}>{currentPage+1} / {last+1}</Text>
          <Pressable style={styles.chip} accessibilityRole="button" disabled={currentPage >= last} onPress={() => setPage(currentPage+1)}>
            <Text style={styles.label}>Next</Text>
          </Pressable>
        </View>}
        </>}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: { padding: SPACING.xl, gap: SPACING.lg, paddingBottom: 48 },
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
  controls: { flexDirection: "row", gap: SPACING.sm, alignItems: "center", flexWrap: "wrap" },
  chip: { minHeight: 44, justifyContent: "center", paddingHorizontal: SPACING.md,
    backgroundColor: PAPER_THEME.cardSolid, borderRadius: RADII.pill, borderWidth: 1, borderColor: PAPER_THEME.border },
  selected: { borderColor: PAPER_THEME.jade[500], backgroundColor: PAPER_THEME.jade[50] },
  word: { fontSize: 26, color: PAPER_THEME.ink, fontWeight: "600" },
  card: {
    backgroundColor: PAPER_THEME.cardSolid,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
    padding: SPACING.lg,
    gap: 14,
  },
  row: { gap: 6 },
  rowTop: { flexDirection: "row", justifyContent: "space-between" },
  label: { fontFamily: FONTS.outfitSemiBold, fontSize: 14, color: PAPER_THEME.ink },
  count: { fontFamily: FONTS.mono, fontSize: 12, color: PAPER_THEME.muted },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: PAPER_THEME.bg,
    overflow: "hidden",
  },
  fill: { height: "100%", borderRadius: 4 },
});
