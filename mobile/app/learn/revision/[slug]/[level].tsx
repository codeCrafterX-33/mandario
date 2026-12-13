import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/api/client";
import type { MobileRevisionResponse } from "@/api/types";
import { StudioHeader } from "@/components/StudioHeader";
import { BookShelfHero } from "@/features/learn/BookShelfHero";
import { FONTS, PAPER_THEME, SPACING } from "@/theme/tokens";

export default function RevisionLevelScreen() {
  const { slug, level } = useLocalSearchParams<{ slug: string; level: string }>();
  const router = useRouter();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["mobile-revision"],
    queryFn: () => apiFetch<MobileRevisionResponse>("/api/mobile/revision"),
  });
  const track = data?.series.find(({ id }) => id === slug)?.tracks.find(({ id }) => id === level);
  return (
    <View style={styles.root}>
      <StudioHeader eyebrow="LESSON REVISION" title={track?.title ?? "Revision Library"} />
      <ScrollView>
        {isPending ? (
          <ScreenSkeleton variant="shelf" label="Loading revision notebooks" style={styles.shelf} />
        ) : !track && isError ? (
          <Pressable accessibilityRole="button" onPress={() => void refetch()}>
            <Text style={styles.message}>Couldn’t load the revision notebooks. Try again</Text>
          </Pressable>
        ) : !track?.lessons.length ? (
          <Text style={styles.message}>These revision notebooks are unavailable.</Text>
        ) : (
          <BookShelfHero notebooks topBadge="LESSON NOTEBOOKS" brandZh={track.chineseTitle} lessons={track.lessons} onSelectLesson={(lesson) =>
            router.push({ pathname: "/learn/revision/[slug]", params: { slug: lesson } })} />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  shelf: { padding: SPACING.xl },
  message: { padding: SPACING.xl, color: PAPER_THEME.muted, fontFamily: FONTS.outfit },
});
