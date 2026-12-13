import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/api/client";
import type { MobileProfileResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { StudioHeader } from "@/components/StudioHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

const TRACKS = [
  "elementary-1",
  "hsk-1",
  "hsk-2",
  "hsk-3",
  "hsk-4",
  "hsk-5",
  "hsk-6",
] as const;

export default function LearningGoalScreen() {
  const { userId } = useMandarioAuth();
  return <GoalEditor key={userId} />;
}

function GoalEditor() {
  const { getToken, isSignedIn, userId } = useMandarioAuth();
  const client = useQueryClient();
  const profileKey = ["mobile-profile", userId];
  const profile = useQuery({
    queryKey: profileKey,
    enabled: isSignedIn,
    refetchOnMount: "always",
    queryFn: async () => apiFetch<MobileProfileResponse>("/api/mobile/profile", { token: await getToken() }),
  });
  const [draft, setDraft] = useState<{ trackId: string; targetDate: string }>();
  const goal = profile.data?.learningGoal;
  const { trackId, targetDate } = draft ?? { trackId: goal?.trackId ?? "hsk-1", targetDate: goal?.targetDate ?? "" };
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const saveGoal = async () => {
    if (saving || !isSignedIn || goal === undefined || profile.isError || profile.isFetching) return;
    setSaving(true);
    setStatus(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Sign in again to save your goal.");
      const result = await apiFetch<{ saved: boolean; learningGoal: MobileProfileResponse["learningGoal"] }>("/api/mobile/profile/goal", {
        method: "PUT",
        token,
        body: { trackId, targetDate: targetDate.trim() || null },
      });
      if (result?.saved !== true || !result.learningGoal) throw new Error("Couldn’t confirm your goal. Try again.");
      client.setQueryData<MobileProfileResponse>(profileKey, current =>
        current && { ...current, learningGoal: result.learningGoal });
      void client.invalidateQueries({ queryKey: ["mobile-bootstrap"] });
      setDraft(undefined);
      setStatus("Your learning goal is saved.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not save goal.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <StudioHeader eyebrow="STUDY PLAN" title="Learning Goal" />
      <ScrollView contentContainerStyle={styles.content}>
        {!isSignedIn ? <Text style={styles.status}>Sign in to set your learning goal.</Text>
          : profile.isLoading ? <ScreenSkeleton variant="practice" count={2} label="Loading your goal" />
          : profile.isError || goal === undefined ? (
            <Pressable accessibilityRole="button" onPress={() => void profile.refetch()}>
              <Text style={styles.status}>Couldn’t load your goal. Try again</Text>
            </Pressable>
          ) : (
        <View style={styles.card}>
          <Text style={styles.eyebrow}>TARGET TRACK</Text>
          <View style={styles.chips}>
            {TRACKS.map((t) => (
              <Pressable
                key={t}
                style={[styles.chip, trackId === t && styles.chipActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: trackId === t }}
                disabled={saving}
                onPress={() => { setDraft({ trackId: t, targetDate }); setStatus(null); }}
              >
                <Text
                  style={[styles.chipText, trackId === t && { color: "#fff" }]}
                >
                  {t.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.eyebrow}>TARGET EXAM DATE (OPTIONAL, YYYY-MM-DD)</Text>
          <TextInput
            style={styles.input}
            placeholder="2027-06-15"
            placeholderTextColor={PAPER_THEME.subtle}
            value={targetDate}
            editable={!saving}
            onChangeText={date => { setDraft({ trackId, targetDate: date }); setStatus(null); }}
          />

          {status ? <Text style={styles.status}>{status}</Text> : null}

          <Pressable style={styles.primaryBtn} onPress={saveGoal} disabled={saving || profile.isFetching}>
            <Text style={styles.primaryBtnText}>{saving ? "Saving…" : "Save goal"}</Text>
          </Pressable>
        </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: { padding: SPACING.xl, gap: SPACING.lg },
  card: {
    backgroundColor: PAPER_THEME.cardSolid,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  eyebrow: { fontFamily: FONTS.monoBold, fontSize: 10, color: PAPER_THEME.vermilion[600] },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: PAPER_THEME.borderStrong,
  },
  chipActive: { backgroundColor: PAPER_THEME.ink, borderColor: PAPER_THEME.ink },
  chipText: { fontFamily: FONTS.monoMedium, fontSize: 11, color: PAPER_THEME.ink },
  input: {
    backgroundColor: PAPER_THEME.bg,
    borderWidth: 1,
    borderColor: PAPER_THEME.borderStrong,
    borderRadius: RADII.md,
    padding: SPACING.md,
    fontFamily: FONTS.mono,
    fontSize: 14,
    color: PAPER_THEME.ink,
  },
  status: { fontFamily: FONTS.outfitSemiBold, fontSize: 13, color: PAPER_THEME.jade[600] },
  primaryBtn: {
    backgroundColor: PAPER_THEME.vermilion[500],
    borderRadius: RADII.pill,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryBtnText: { fontFamily: FONTS.outfitSemiBold, fontSize: 15, color: "#fff" },
});
