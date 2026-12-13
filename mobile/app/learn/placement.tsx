import { useMandarioAuth } from "@/auth/AuthProvider";
import { withLearningAccess } from "@/auth/withLearningAccess";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/api/client";
import type { MobilePlacementResponse } from "@/api/types";
import { StudioHeader } from "@/components/StudioHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { LaoshiMascot, LaoshiMessage } from "@/components/LaoshiMessage";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

export default withLearningAccess(PlacementScreen);

function PlacementScreen() {
  const { getToken, userId } = useMandarioAuth();
  const router = useRouter();
  const [stageIdx, setStageIdx] = useState(0);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [choice, setChoice] = useState<number | null>(null);
  const [showPinyin, setShowPinyin] = useState(true);
  const [recommendedIndex, setRecommendedIndex] = useState<number | null>(null);

  const { data, isPending, refetch } = useQuery({
    queryKey: ["mobile-placement", userId],
    queryFn: async () => apiFetch<MobilePlacementResponse>("/api/mobile/placement", { token: await getToken() }),
  });

  const stages = data?.stages ?? [];
  const stage = stages[stageIdx];
  const item = stage?.items?.[answers.length];
  const recommended = recommendedIndex === null ? null : stage?.items?.[recommendedIndex];
  const level = stage?.trackId.replace("hsk-", "HSK ");

  function submit() {
    if (!item || choice === null) return;
    const next = [...answers, item.choices[choice].correct];
    // Older servers omit the shared web threshold.
    const threshold = data?.threshold ?? 2;
    const correct = next.filter(Boolean).length;
    setChoice(null);
    if (correct >= threshold && stageIdx < stages.length - 1) {
      setStageIdx(stageIdx + 1);
      setAnswers([]);
    } else if (correct >= threshold || next.length - correct >= threshold) {
      const firstMiss = next.indexOf(false);
      setRecommendedIndex(firstMiss < 0 ? stage.items.length - 1 : firstMiss);
    } else {
      setAnswers(next);
    }
  }

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <StudioHeader eyebrow="DIAGNOSTIC" title="Find my HSK level" />
      <ScrollView contentContainerStyle={styles.content}>
        {recommended ? (
          <View style={styles.card}>
            <Text style={styles.eyebrow}>RECOMMENDED STARTING POINT</Text>
            <Text accessibilityRole="header" style={styles.title}>{level} · {recommended.lessonTitle}</Text>
            <LaoshiMessage celebrate message="Based on your answers, I’d start with this lesson." />
            <Pressable
              accessibilityRole="button"
              style={styles.primaryBtn}
              onPress={() => router.replace({ pathname: "/learn/[slug]", params: { slug: recommended.slug } })}
            >
              <Text style={styles.primaryBtnText}>Start recommended lesson</Text>
            </Pressable>
          </View>
        ) : item ? (
          <>
            <View style={styles.mascotRow}>
              <Text accessibilityLiveRegion="polite" style={styles.eyebrow}>
                {level} · QUESTION {answers.length + 1}
              </Text>
              <LaoshiMascot compact />
            </View>
            <View key={item.slug} style={styles.card}>
              <Text style={styles.prompt}>{item.prompt}</Text>
              <Text style={styles.hanzi}>{item.sentence}</Text>
              {item.choices.some(option => option.pinyin) && (
                <Pressable accessibilityRole="switch" accessibilityState={{ checked: showPinyin }}
                  onPress={() => setShowPinyin(!showPinyin)} style={styles.choice}>
                  <Text style={styles.body}>Pinyin {showPinyin ? "on" : "off"}</Text>
                </Pressable>
              )}
              {item.choices.map((option, index) => (
                <Pressable key={index} accessibilityRole="button" accessibilityState={{ selected: choice === index }}
                  style={[styles.choice, choice === index && styles.choiceSelected]} onPress={() => setChoice(index)}>
                  <Text style={styles.body}>{option.text}</Text>
                  {showPinyin && option.pinyin && <Text style={styles.body}>{option.pinyin}</Text>}
                </Pressable>
              ))}
            </View>
            <Pressable accessibilityRole="button" disabled={choice === null}
              style={[styles.primaryBtn, choice === null && styles.disabled]} onPress={submit}>
              <Text style={styles.primaryBtnText}>Check and continue</Text>
            </Pressable>
          </>
        ) : !isPending ? (
          <View style={styles.card}>
            <Text style={styles.body}>The placement check couldn’t load. Check your connection and try again.</Text>
            <Pressable accessibilityRole="button" style={styles.primaryBtn} onPress={() => void refetch()}>
              <Text style={styles.primaryBtnText}>Try again</Text>
            </Pressable>
          </View>
        ) : (
          <ScreenSkeleton variant="practice" label="Loading placement check" />
        )}
        <Pressable accessibilityRole="button" style={styles.choice} onPress={() => router.replace("/learn/levels")}>
          <Text style={styles.body}>Browse HSK levels →</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: { padding: SPACING.xl, gap: SPACING.lg, paddingBottom: 48 },
  mascotRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: SPACING.sm },
  eyebrow: {
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    letterSpacing: 1.4,
    color: PAPER_THEME.vermilion[600],
  },
  card: {
    backgroundColor: PAPER_THEME.cardSolid,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
    padding: SPACING.lg,
    gap: 10,
  },
  title: { fontFamily: FONTS.serif, fontSize: 30, color: PAPER_THEME.ink },
  prompt: { fontFamily: FONTS.outfitSemiBold, fontSize: 15, color: PAPER_THEME.ink },
  hanzi: { fontSize: 22, color: PAPER_THEME.ink },
  body: { fontFamily: FONTS.outfit, fontSize: 14, color: PAPER_THEME.ink },
  choice: {
    padding: SPACING.md,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
    backgroundColor: PAPER_THEME.bg,
  },
  choiceSelected: {
    borderColor: PAPER_THEME.vermilion[500],
    backgroundColor: PAPER_THEME.vermilion[50],
  },
  primaryBtn: {
    backgroundColor: PAPER_THEME.vermilion[500],
    borderRadius: RADII.pill,
    paddingVertical: 15,
    alignItems: "center",
  },
  primaryBtnText: { fontFamily: FONTS.outfitSemiBold, fontSize: 15, color: "#fff" },
  disabled: { opacity: 0.5 },
});
