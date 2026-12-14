import { LithoLanding, LithoHomeHeader } from "@/features/home/LithoLanding";
import { PracticeWeek } from "@/features/home/PracticeWeek";
import React, { useCallback, useRef, useState } from "react";
import {
  AppState,
  useWindowDimensions,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { StatusBar } from "expo-status-bar";
import { homeStudyPath } from "@/features/learn/lessonResume";
import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, BookOpen, GraduationCap, Headphones, Layers, PenTool, Sparkles } from "lucide-react-native";
import { apiFetch } from "@/api/client";
import type { MobileBootstrapResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { LithoGrainBackdrop } from "@/components/LithoGrainBackdrop";
import { useTabScrollInsets } from "@/components/tabClearance";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { LithoHomeBackdrop, useHomeReducedMotion } from "@/features/home/LithoHomeBackdrop";
import { HOME_MORPH_HEIGHTS } from "@/features/home/lithoMotion";
import { nativeReturnPath } from "@/auth/nativeReturnPath";
import { FONTS, LITHO_THEME, RADII, SPACING } from "@/theme/tokens";

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const tabInsets = useTabScrollInsets();
  const tabHeight = tabInsets.contentInset?.bottom ?? 0;
  const router = useRouter();
  const scroll = useSharedValue(0);
  const dimensions = useWindowDimensions();
  const plan = useRef(0);
  const panel = useRef<React.ElementRef<typeof Animated.ScrollView>>(null);
  const reduced = useHomeReducedMotion();
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [contentHeight, setContentHeight] = useState(0);
  const updateScroll = useAnimatedScrollHandler(({ contentOffset }) => {
    scroll.value = contentOffset.y;
  });
  const { getToken, isConfigured, isSignedIn, firstName, userId } = useMandarioAuth();

  const { data, refetch, isError } = useQuery({
    queryKey: ["mobile-bootstrap"],
    queryFn: async () => {
      const token = await getToken();
      return apiFetch<MobileBootstrapResponse>("/api/mobile/bootstrap", {
        token,
      });
    },
  });

  useFocusEffect(useCallback(() => {
    if (!isSignedIn) return;
    const refresh = () => void refetch({ cancelRefetch: false });
    refresh();
    const listener = AppState.addEventListener("change", state => {
      if (state === "active") refresh();
    });
    return () => listener.remove();
  }, [isSignedIn, refetch]));

  const overview = isSignedIn && data?.authenticated && !data.previewMode ? data : undefined;
  const course = overview?.courseAction ?? data?.nextAction;
  const exam = overview?.activeExam;
  const due = overview?.stats.dueWords;
  const studios = [
    {
      title: "Guided Course",
      subtitle: "Elementary 1 & HSK 1–6 lessons",
      icon: BookOpen,
      onPress: () => router.push("/(tabs)/learn"),
    },
    {
      title: "HSK Mock Exams",
      subtitle: "Timed HSK 1–6 papers & scoring",
      icon: GraduationCap,
      onPress: () => router.push("/(tabs)/exams"),
    },
    {
      title: "Vocabulary Studio",
      subtitle: "Spaced-repetition flashcards",
      icon: Layers,
      onPress: () => router.push("/(tabs)/vocabulary"),
    },
    {
      title: "Listening Studio",
      subtitle: "Guided Mandarin comprehension",
      icon: Headphones,
      onPress: () => router.push("/learn/listening"),
    },
    {
      title: "Character Lab",
      subtitle: "Stroke order, tracing & writing",
      icon: PenTool,
      onPress: () => router.push("/learn/characters"),
    },
    {
      title: "Quick Review",
      subtitle: "Daily due words & grammar",
      icon: Sparkles,
      onPress: () => router.push("/learn/quick-review"),
    },
  ];

  const maxScroll = Math.max(0, contentHeight + tabHeight - viewport.height);
  const glyphRange = Math.max(1, Math.min(viewport.height * HOME_MORPH_HEIGHTS, maxScroll));
  const jump = (y: number) => panel.current?.scrollTo({ y, animated: !reduced });

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <LithoGrainBackdrop />
      {viewport.width > 0 && viewport.height > 0 && (
        <LithoHomeBackdrop scroll={scroll} width={viewport.width} height={viewport.height} range={glyphRange} maxScroll={maxScroll} />
      )}
      <LithoHomeHeader signedIn={isSignedIn} configured={isConfigured} top={insets.top}
        onHome={() => jump(0)} onPlan={() => jump(Math.max(0, plan.current - insets.top - 56))} />
      <Animated.ScrollView
        {...tabInsets}
        ref={panel}
        onScroll={updateScroll}
        onLayout={({ nativeEvent: { layout: { width, height } } }) => {
          setViewport(current => current.width === width && current.height === height ? current : { width, height });
        }}
        onContentSizeChange={(_, height) => setContentHeight(height)}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        <LithoLanding scroll={scroll} reduced={reduced} top={insets.top}
          width={viewport.width || dimensions.width} height={(viewport.height || dimensions.height) - tabHeight} />
        <View style={styles.content} onLayout={event => { plan.current = event.nativeEvent.layout.y; }}>
          {isSignedIn && (
            <View style={styles.hero}>
              <Text style={styles.continueTitle} accessibilityRole="header">
                {firstName ? `Welcome back, ${firstName}` : "Your study plan"}
              </Text>
              {overview ? (
                <Pressable accessibilityRole="button" onPress={() => router.push("/profile/progress")}>
                  <Text style={styles.heroBody}>
                    {overview.stats.completedLessons} lessons completed · {overview.stats.masteredWords} words mastered
                  </Text>
                  <Text style={styles.continueEyebrow}>VIEW PROGRESS →</Text>
                </Pressable>
              ) : isError || data ? (
                <Pressable accessibilityRole="button" onPress={() => void refetch()}>
                  <Text style={styles.heroBody}>Couldn’t refresh your progress. Tap to retry.</Text>
                </Pressable>
              ) : <ScreenSkeleton variant="summary" tone="dark" label="Loading your progress" />}
            </View>
          )}

          {exam && Date.parse(exam.expiresAt) > Date.now() && (
            <Pressable accessibilityRole="button" style={styles.continueCard}
              onPress={() => router.push({ pathname: "/exam/[slug]/attempt", params: { slug: exam.slug, attemptId: exam.attemptId } })}>
              <Text style={styles.continueEyebrow}>RESUME TIMED EXAM →</Text>
              <Text style={styles.continueTitle}>{exam.title}</Text>
              <Text style={styles.continueDetail}>Ends at {new Date(exam.expiresAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</Text>
            </Pressable>
          )}
          {(!isSignedIn || overview) && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={course?.title ?? "Begin Lesson 1"}
              style={styles.continueCard}
              onPress={() => router.push(nativeReturnPath(homeStudyPath(course?.href)) ?? "/(tabs)/learn")}
            >
              <View style={styles.continueHeader}>
                <Text style={styles.continueEyebrow}>
                  {course?.action?.toUpperCase() ?? "START LEARNING"}
                </Text>
                <ArrowUpRight color={LITHO_THEME.text} size={18} />
              </View>
              <Text style={styles.continueTitle}>
                {course?.title ?? "Begin Lesson 1"}
              </Text>
              <Text style={styles.continueDetail}>
                {course?.detail ?? "Elementary Comprehensive I · Foundations"}
              </Text>
            </Pressable>
          )}
          {isSignedIn && userId && <PracticeWeek key={userId} userId={userId} />}
          {overview?.nextAction?.href.startsWith("/learn/hsk/listening?") && (
            <Pressable accessibilityRole="button" style={styles.continueCard}
              onPress={() => router.push(nativeReturnPath(overview.nextAction.href) ?? "/learn/hsk/listening")}>
              <Text style={styles.continueEyebrow}>CONTINUE LISTENING →</Text>
              <Text style={styles.continueTitle}>{overview.nextAction.title}</Text>
            </Pressable>
          )}
          {due !== undefined && (
            <Pressable accessibilityRole="button" style={styles.continueCard}
              onPress={() => router.push(due ? "/vocabulary?due=1" : "/learn/quick-review")}>
              <Text style={styles.continueEyebrow}>{due ? "REVIEW NOW" : "QUICK PRACTICE"} →</Text>
              <Text style={styles.continueTitle}>{due ? `${due} ${due === 1 ? "word" : "words"} due for review` : "All caught up on vocabulary"}</Text>
            </Pressable>
          )}

          <Text style={styles.sectionLabel}>STUDY STUDIOS</Text>
          <View style={styles.grid}>
            {studios.map((studio) => {
              const Icon = studio.icon;
              return (
                <Pressable
                  accessibilityRole="button"
                  key={studio.title}
                  style={styles.studioCard}
                  onPress={studio.onPress}
                >
                  <Icon color={LITHO_THEME.text} size={20} />
                  <Text style={styles.studioTitle}>{studio.title}</Text>
                  <Text style={styles.studioSubtitle}>{studio.subtitle}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: LITHO_THEME.bg,
  },
  content: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xxxl,
    gap: SPACING.xl,
  },
  hero: {
    gap: SPACING.md,
    paddingVertical: SPACING.md,
  },
  heroBody: {
    fontFamily: FONTS.outfit,
    fontSize: 15,
    lineHeight: 23,
    color: LITHO_THEME.body,
  },
  continueCard: {
    backgroundColor: LITHO_THEME.surfaceElevated,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: LITHO_THEME.border,
    padding: SPACING.xl,
    gap: 6,
  },
  continueHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  continueEyebrow: {
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    letterSpacing: 1.6,
    color: "#f3aa82",
  },
  continueTitle: {
    fontFamily: FONTS.serif,
    fontSize: 26,
    color: LITHO_THEME.text,
  },
  continueDetail: {
    fontFamily: FONTS.outfit,
    fontSize: 13,
    color: LITHO_THEME.muted,
  },
  sectionLabel: {
    fontFamily: FONTS.monoMedium,
    fontSize: 11,
    letterSpacing: 1.8,
    color: LITHO_THEME.muted,
    marginTop: SPACING.sm,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.md,
  },
  studioCard: {
    width: "48%",
    backgroundColor: LITHO_THEME.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: LITHO_THEME.border,
    padding: SPACING.lg,
    gap: 8,
  },
  studioTitle: {
    fontFamily: FONTS.outfitSemiBold,
    fontSize: 15,
    color: LITHO_THEME.text,
  },
  studioSubtitle: {
    fontFamily: FONTS.outfit,
    fontSize: 12,
    lineHeight: 17,
    color: LITHO_THEME.muted,
  },
});
