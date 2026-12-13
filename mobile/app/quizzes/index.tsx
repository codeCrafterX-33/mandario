import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/api/client";
import type { MobileQuizzesResponse } from "@/api/types";
import { StudioHeader } from "@/components/StudioHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

export default function QuizzesScreen() {
  const router = useRouter();
  const { level } = useLocalSearchParams<{ level?: string }>();
  const [manualLevel, setManualLevel] = useState<number | null>();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["mobile-quizzes"],
    queryFn: () => apiFetch<MobileQuizzesResponse>("/api/mobile/quizzes"),
  });

  const levels = [...new Set(data?.checkpoints.map(cp => cp.hskLevel))].sort((a, b) => a - b);
  const requested = manualLevel === undefined ? Number(level) : manualLevel;
  const levelFilter = requested && levels.includes(requested) ? requested : null;
  const checkpoints = (data?.checkpoints ?? []).filter(
    (c) => levelFilter === null || c.hskLevel === levelFilter,
  );
  const drills = data?.skillDrills ?? [];

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <StudioHeader eyebrow="CHECKPOINTS & DRILLS" title="Focused Chinese Quizzes" />
      <ScrollView contentContainerStyle={styles.content}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {[null, ...levels].map((lvl) => {
            const active = lvl === levelFilter;
            return (
              <Pressable
                key={String(lvl)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.pill, active && styles.pillActive]}
                onPress={() => setManualLevel(lvl)}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  {lvl === null ? "All HSK" : `HSK ${lvl}`}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {isError ? (
          <Pressable accessibilityRole="button" style={styles.card} onPress={() => void refetch()}>
            <Text style={styles.cardTitle}>Couldn’t load quizzes. Try again</Text>
          </Pressable>
        ) : isLoading ? (
          <ScreenSkeleton variant="cards" label="Loading quizzes" />
        ) : (
          <>
            <Text style={styles.sectionLabel}>UNIT CHECKPOINTS</Text>
            {checkpoints.map((cp) => (
              <View key={cp.id} style={styles.card}>
                <Pressable accessibilityRole="button" onPress={() => router.push(`/exam/${cp.slug}` as never)}>
                  <Text style={styles.eyebrow}>
                    HSK {cp.hskLevel} · UNIT {cp.unitNumber} · {cp.duration} MIN
                  </Text>
                  <Text style={styles.cardTitle}>{cp.title}</Text>
                  <Text style={styles.muted}>{cp.lessonRange}</Text>
                  <Text style={styles.muted}>{cp.questionCount} questions · {cp.subjects.join(" / ")}</Text>
                  <Text style={styles.muted}>{cp.description}</Text>
                  <Text style={styles.eyebrow}>Start checkpoint →</Text>
                </Pressable>
                <Pressable accessibilityRole="button" style={styles.action}
                  onPress={() => router.push({ pathname: "/(tabs)/learn", params: { track: `hsk-${cp.hskLevel}`, unit: String(cp.unitNumber) } })}>
                  <Text style={styles.pillText}>Review lessons →</Text>
                </Pressable>
              </View>
            ))}

            <Text style={styles.sectionLabel}>SKILL DRILLS</Text>
            {drills.map((d) => (
              <Pressable
                key={d.id}
                accessibilityRole="button"
                style={styles.card}
                onPress={() => router.push(`/exam/${d.slug}` as never)}
              >
                <Text style={styles.eyebrow}>
                  {d.categoryName} · {d.questionCount} QUESTIONS · {d.isFree ? "Free" : "Included"}
                </Text>
                <Text style={styles.cardTitle}>{d.title}</Text>
                <Text style={styles.muted}>{d.duration} min</Text>
              </Pressable>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  action: { minHeight: 44, justifyContent: "center" },
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: { padding: SPACING.xl, gap: SPACING.md, paddingBottom: 48 },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
    backgroundColor: PAPER_THEME.card,
  },
  pillActive: { backgroundColor: PAPER_THEME.ink, borderColor: PAPER_THEME.ink },
  pillText: { fontFamily: FONTS.monoMedium, fontSize: 12, color: PAPER_THEME.ink },
  pillTextActive: { color: "#fff" },
  sectionLabel: {
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    letterSpacing: 1.5,
    color: PAPER_THEME.vermilion[600],
    marginTop: SPACING.sm,
  },
  card: {
    backgroundColor: PAPER_THEME.cardSolid,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
    padding: SPACING.lg,
    gap: 4,
  },
  eyebrow: { fontFamily: FONTS.mono, fontSize: 10, color: PAPER_THEME.subtle },
  cardTitle: { fontFamily: FONTS.serif, fontSize: 22, color: PAPER_THEME.ink },
  muted: { fontFamily: FONTS.outfit, fontSize: 13, color: PAPER_THEME.muted },
});
