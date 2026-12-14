import React, { useMemo, useRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Image as ExpoImage } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { assetUrl } from "@/api/client";
import { FixedStudyHeader } from "@/components/FixedStudyHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { usePreviousPage } from "@/components/usePreviousPage";
import { coverArt } from "@/features/learn/BookOverview";
import { BookShelfHero } from "@/features/learn/BookShelfHero";
import { ContinueLearning } from "@/features/learn/ContinueLearning";
import { useCourseLibrary } from "@/features/learn/useCourseLibrary";
import { CourseCharacterBanner, CourseTools } from "@/features/learn/CourseTools";
import { CourseStudyTools, CourseSyllabus } from "@/features/learn/CourseRoadmap";
import { CourseWordBank } from "@/features/learn/CourseWordBank";
import { coursePage } from "@/features/learn/coursePage";
import { bookshelfParent, isLessonTrack } from "@/features/learn/courseRoutes";
import { HEADER_TARGET, FONTS } from "@/theme/tokens";

export default function CourseBooksScreen() {
  const router = useRouter();
  const { track, unit } = useLocalSearchParams<{ track?: string; unit?: string }>();
  const { data, isLoading, isError, refetch, study, resume, lastStudied, courseAction } =
    useCourseLibrary(isLessonTrack(track) ? track : undefined);
  const activeTrack = data?.tracks.find(item => item.id === track);
  const previous = usePreviousPage(activeTrack?.title ?? "Bookshelf");
  const page = useMemo(() => activeTrack && coursePage(activeTrack, data?.progress), [activeTrack, data?.progress]);
  const scroll = useRef<ScrollView>(null);
  const deckTop = useRef(0);
  if (!isLessonTrack(track)) return <Redirect href="/(tabs)/learn" />;
  const hsk = track !== "elementary-1";
  const parent = bookshelfParent(track);
  const preferredSlug = resume?.slug ?? lastStudied?.slug;
  const reviewUnit = unit ? page?.lessons.filter(lesson => String(lesson.unitNumber) === unit) : undefined;
  const initialSlug = reviewUnit?.length && !reviewUnit.some(lesson => lesson.slug === preferredSlug)
    ? reviewUnit[0].slug : preferredSlug;
  const fromParent = previous.label === (hsk ? "HSK Levels" : "Learn Chinese");
  function openLesson(slug: string) {
    const activity = resume?.slug === slug ? resume.activity : undefined;
    router.push({ pathname: "/learn/[slug]", params: { slug, from: "books", ...(activity && { activity }) } });
  }

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      <ExpoImage source={{ uri: assetUrl(coverArt) }} contentFit="cover" style={StyleSheet.absoluteFill} />
      <View style={s.wash} pointerEvents="none" />
      <View style={s.topbar}>
        <FixedStudyHeader horizontalPadding={16} maxWidth={1164}>
          <View style={s.nav} accessibilityLabel="Course library navigation">
            <Pressable accessibilityRole="link" style={s.back} onPress={fromParent ? previous.goBack : () => router.push(parent)}>
              <Text style={s.backLabel}>{hsk ? "← All HSK Levels" : "← All Course Books"}</Text>
            </Pressable>
            <Pressable accessibilityRole="link" style={s.switch} onPress={() => router.push(hsk ? "/(tabs)/learn" : "/learn/levels")}>
              <Text style={s.switchLabel}>{hsk ? "All Course Books →" : "Browse Mandario HSK →"}</Text>
            </Pressable>
          </View>
        </FixedStudyHeader>
      </View>
      <ScrollView ref={scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <View style={s.resume}><ContinueLearning study={study} track={track} shelfLoading={isLoading} /></View>
        {isLoading ? (
          <ScreenSkeleton variant="shelf" label="Loading lessons" style={s.section} />
        ) : !page && isError ? (
          <Pressable accessibilityRole="button" onPress={() => void refetch()}><Text style={s.loading}>Couldn’t load lessons. Try again</Text></Pressable>
        ) : !page?.lessons.length ? (
          <Text style={s.loading}>Lessons for this volume are coming soon.</Text>
        ) : (
          <>
            <BookShelfHero key={track} lessons={page.lessons} initialSlug={initialSlug}
              lastStudiedSlug={lastStudied?.slug} progress={page.progress} topBadge={activeTrack?.badge}
              brandZh={activeTrack?.chineseTitle} onSelectLesson={openLesson} />
            <View style={s.section}>
              <View style={s.banner}><CourseCharacterBanner track={track} /></View>
              <CourseStudyTools page={page} track={track} resumeSlug={resume?.slug} courseAction={courseAction} onLesson={openLesson} />
            </View>
            <View style={s.section} onLayout={e => { deckTop.current = e.nativeEvent.layout.y; }}>
              <CourseWordBank key={track} trackId={track} onPageChange={() => scroll.current?.scrollTo({ y: deckTop.current, animated: false })} />
            </View>
            <View style={s.section}>
              <CourseSyllabus key={`${track}:${unit ?? "all"}`} page={page} track={track} initialUnit={unit} onLesson={openLesson} />
              <CourseTools track={track} belowRoadmap />
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f2eadb" },
  wash: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(250,245,233,.72)" },
  topbar: { backgroundColor: "rgba(247,241,227,.92)", borderBottomColor: "#dfd4bf", borderBottomWidth: 1, paddingBottom: 8 },
  nav: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", justifyContent: "space-between", columnGap: 8 },
  back: { justifyContent: "center", minHeight: HEADER_TARGET, minWidth: HEADER_TARGET, maxWidth: "100%" },
  backLabel: {
    color: "#28261f", fontFamily: FONTS.archivoBold, fontSize: 14, paddingVertical: 8, paddingHorizontal: 12,
    borderColor: "#d5cbb9", backgroundColor: "#fffaf0", borderWidth: 1, borderRadius: 99, overflow: "hidden",
  },
  switch: { minHeight: 44, maxWidth: "100%", justifyContent: "center" },
  switchLabel: { color: "#665e50", fontFamily: FONTS.archivoBold, fontSize: 12.5 },
  content: { paddingBottom: 60 },
  resume: { alignSelf: "center", width: "100%", maxWidth: 1092, padding: 16 },
  section: { alignSelf: "center", width: "100%", maxWidth: 1152, paddingHorizontal: 16 },
  banner: { marginTop: 30, marginBottom: 24 },
  loading: { fontFamily: FONTS.archivo, color: "#665e50", fontSize: 14, padding: 18 },
});
