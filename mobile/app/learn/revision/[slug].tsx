import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { withLearningAccess } from "@/auth/withLearningAccess";
import React from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { apiFetch, assetUrl } from "@/api/client";
import type { MobileRevisionResponse } from "@/api/types";
import { RevisionReader, type RevisionSheet } from "@/features/learn/RevisionReader";
import { RevisionWebReader } from "@/features/learn/RevisionWebReader";
import { FixedStudyHeader, StudyBackLink } from "@/components/FixedStudyHeader";
import { StudioHeader } from "@/components/StudioHeader";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

export default withLearningAccess(RevisionSheetScreen);

function RevisionSheetScreen() {
  const { getToken, userId } = useMandarioAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [readingMode, setReadingMode] = React.useState(false);
  const { slug, fromLesson, returnActivity } = useLocalSearchParams<{ slug: string; fromLesson?: string; returnActivity?: string }>();
  React.useEffect(() => { setReadingMode(false); }, [slug]);
  const series = useQuery({
    queryKey: ["mobile-revision"],
    queryFn: () => apiFetch<MobileRevisionResponse>("/api/mobile/revision"),
  });
  const volume = series.data?.series.find((item) => item.id === slug);
  const isSeries = slug === "hsk" || slug === "comprehensive" || Boolean(volume);
  const { data, isPending, refetch } = useQuery({
    queryKey: ["mobile-revision-sheet", userId, slug],
    enabled: Boolean(slug && !isSeries),
    queryFn: async () =>
      apiFetch<RevisionSheet>(`/api/mobile/revision/${slug}`, { token: await getToken() }),
  });

  if (isSeries) {
    return (
      <View style={styles.root}>
        <StudioHeader eyebrow="REVISION VOLUMES" title={volume?.title ?? "Lesson Revision"} />
        <ScrollView contentContainerStyle={styles.content}>
          {series.isPending ? (
            <ScreenSkeleton variant="cards" label="Loading revision volumes" />
          ) : !volume && series.isError ? (
            <Pressable accessibilityRole="button" style={styles.action} onPress={() => void series.refetch()}>
              <Text style={styles.body}>Couldn’t load the revision volumes. Try again</Text>
            </Pressable>
          ) : !volume?.tracks.length ? (
            <Text style={styles.muted}>No revision volumes are available yet.</Text>
          ) : volume.tracks.map((track) => (
            <Pressable key={track.id} style={styles.card} accessibilityRole="button" onPress={() => router.push({ pathname: "/learn/revision/[slug]/[level]", params: { slug, level: track.id } })}>
              <Text style={styles.subTitle}>{track.title}</Text>
              <Text style={styles.body}>{track.subtitle}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    );
  }

  const lesson = data?.lesson;
  const backLabel = fromLesson === "1" ? "Back to lesson" : "Lesson notebooks";

  function goBack() {
    if (router.canGoBack()) return router.back();
    if (fromLesson === "1" && slug) {
      const activity = typeof returnActivity === "string" && /^[a-z0-9_-]+$/i.test(returnActivity)
        ? returnActivity : undefined;
      router.replace({ pathname: "/learn/[slug]", params: { slug, ...(activity ? { activity } : {}) } });
      return;
    }
    router.replace("/learn/revision");
  }

  const nativeReader = (Platform?.OS === "ios" || Platform?.OS === "android") && Boolean(data && lesson);
  const fullScreen = nativeReader && readingMode;
  const goToPractice = () => router.push({ pathname: "/learn/[slug]", params: { slug } });
  const goToNotes = () => router.push({ pathname: "/profile/notes", params: { lesson: slug } });

  return (
    <View style={[styles.root, fullScreen && { paddingTop: insets.top }]}>
      <StatusBar style={fullScreen ? "dark" : "light"} />
      {!nativeReader && <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
        <Image source={{ uri: assetUrl("/images/mandario/word-bank-painting.webp") }} style={StyleSheet.absoluteFill}
          contentFit="cover" contentPosition="top" />
        <View style={styles.wash} />
      </View>}
      {!fullScreen && <View style={styles.header}>
        <FixedStudyHeader color="#fff8ed" horizontalPadding={16}>
          <StudyBackLink label={backLabel} onPress={goBack} />
        </FixedStudyHeader>
      </View>}
      {nativeReader && data ? (
        <RevisionWebReader {...data} owner={userId} backLabel={backLabel} onBack={goBack} onPractise={goToPractice} onNotes={goToNotes} onReadingModeChange={setReadingMode} />
      ) : <ScrollView contentContainerStyle={styles.readingContent} showsVerticalScrollIndicator={false}>
        {isPending && slug ? (
          <ScreenSkeleton variant="reader" label="Loading revision book" />
        ) : !data || !lesson ? (
          <>
            <Text accessibilityRole="alert" style={styles.muted}>This revision book couldn’t load.</Text>
            {slug && <Pressable accessibilityRole="button" style={styles.action} onPress={() => void refetch()}>
              <Text style={styles.body}>Try again</Text>
            </Pressable>}
          </>
        ) : (
          <>
            <View style={styles.heading}>
              <Text accessibilityRole="header" style={styles.lessonTitle}>{lesson.title}</Text>
              <Text style={styles.metadata}>
                Lesson {lesson.number} · <Text style={styles.hanzi}>{lesson.chinese}</Text> · {lesson.pinyin}
              </Text>
            </View>
            <View style={styles.studyTools}>
              <Pressable style={styles.action} accessibilityRole="link" onPress={goToPractice}>
                <Text style={styles.body}>Practise</Text>
              </Pressable>
              <Pressable style={styles.action} accessibilityRole="link" onPress={goToNotes}>
                <Text style={styles.body}>Write a study note</Text>
              </Pressable>
            </View>
            <RevisionReader key={lesson.slug} {...data} owner={userId} />
          </>
        )}
      </ScrollView>}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: { padding: SPACING.xl, gap: SPACING.lg, paddingBottom: 48 },
  card: { backgroundColor: PAPER_THEME.cardSolid, borderRadius: RADII.lg, borderWidth: 1, borderColor: PAPER_THEME.border, padding: SPACING.lg, gap: 12 },
  subTitle: { fontFamily: FONTS.serif, fontSize: 20, color: PAPER_THEME.ink },
  header: { backgroundColor: "#100d09", paddingBottom: 5 },
  wash: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(250,247,242,0.79)" },
  readingContent: { width: "100%", maxWidth: 860, alignSelf: "center", paddingHorizontal: 16, paddingTop: 4, paddingBottom: 52, gap: 7 },
  heading: { gap: 4 },
  lessonTitle: { color: "#18181b", fontWeight: "700", fontSize: 25, lineHeight: 31 },
  metadata: { color: "#52525b", lineHeight: 22, fontSize: 14 },
  hanzi: { color: "#173e31", fontWeight: "700" },
  studyTools: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginVertical: 2 },
  action: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 6, justifyContent: "center", backgroundColor: "#fffaf0", borderColor: "#cdbfa9", borderWidth: 1, borderRadius: 8 },
  body: { color: "#173e31", fontSize: 14, fontWeight: "600" },
  muted: { color: PAPER_THEME.muted, fontSize: 14, lineHeight: 22 },
});
