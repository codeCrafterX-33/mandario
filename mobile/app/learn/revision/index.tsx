import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/api/client";
import type { MobileRevisionResponse } from "@/api/types";
import { StudioHeader } from "@/components/StudioHeader";
import { BookShelfHero } from "@/features/learn/BookShelfHero";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

export default function RevisionLibraryScreen() {
  const router = useRouter();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["mobile-revision"],
    queryFn: () => apiFetch<MobileRevisionResponse>("/api/mobile/revision"),
  });

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <StudioHeader eyebrow="STUDY BOOKS" title="Lesson Revision" />
      <ScrollView contentContainerStyle={styles.content}>
        {data?.series?.[0]?.tracks?.[0]?.lessons?.length ? (
          <BookShelfHero
            lessons={data.series[0].tracks[0].lessons}
            notebooks
            topBadge="REVISION SHELF"
            brandZh={data.series[0].chineseTitle}
            onSelectLesson={(slug) =>
              router.push(`/learn/revision/${slug}` as never)
            }
          />
        ) : null}
        {isPending ? (
          <ScreenSkeleton variant="shelf" label="Loading revision library" />
        ) : !data && isError ? (
          <Pressable accessibilityRole="button" style={styles.card} onPress={() => void refetch()}>
            <Text style={styles.muted}>Couldn’t load the revision library. Try again</Text>
          </Pressable>
        ) : !data?.series?.length ? (
          <Text style={styles.muted}>No revision books are available yet.</Text>
        ) : (
          data.series.map((s) => (
            <View key={s.id} style={styles.seriesBlock}>
              <Text style={styles.seriesChinese}>{s.chineseTitle}</Text>
              <Text style={styles.seriesTitle}>{s.title}</Text>
              <Text style={styles.muted}>{s.description}</Text>

              {s.tracks.map((track) => (
                <View key={track.id} style={styles.trackBlock}>
                  <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/learn/revision/[slug]/[level]", params: { slug: s.id, level: track.id } })}>
                    <Text style={styles.trackHeading}>{track.title}</Text>
                  </Pressable>
                  {track.lessons.map((lesson) => (
                    <Pressable
                      key={lesson.slug}
                      style={styles.card}
                      onPress={() =>
                        router.push(`/learn/revision/${lesson.slug}` as never)
                      }
                    >
                      <Text style={styles.eyebrow}>
                        LESSON {lesson.number} · {lesson.wordCount} WORDS
                      </Text>
                      <Text style={styles.lessonChinese}>{lesson.chinese}</Text>
                      <Text style={styles.lessonTitle}>{lesson.title}</Text>
                    </Pressable>
                  ))}
                </View>
              ))}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: { padding: SPACING.xl, gap: SPACING.xl, paddingBottom: 48 },
  seriesBlock: { gap: SPACING.md },
  seriesChinese: { fontFamily: FONTS.serif, fontSize: 18, color: PAPER_THEME.vermilion[600] },
  seriesTitle: { fontFamily: FONTS.serif, fontSize: 30, color: PAPER_THEME.ink },
  trackBlock: { gap: SPACING.sm, marginTop: SPACING.sm },
  trackHeading: { fontFamily: FONTS.monoBold, fontSize: 12, color: PAPER_THEME.ink },
  card: {
    backgroundColor: PAPER_THEME.cardSolid,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
    padding: SPACING.lg,
    gap: 4,
  },
  eyebrow: { fontFamily: FONTS.mono, fontSize: 10, color: PAPER_THEME.subtle },
  lessonChinese: { fontFamily: FONTS.serif, fontSize: 22, color: PAPER_THEME.ink },
  lessonTitle: { fontFamily: FONTS.outfitSemiBold, fontSize: 14, color: PAPER_THEME.ink },
  muted: { fontFamily: FONTS.outfit, fontSize: 14, color: PAPER_THEME.muted },
});
