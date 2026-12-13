import { DashboardHeader } from "@/components/DashboardHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { Image } from "expo-image";
import { ArrowUpRight, BookOpen } from "lucide-react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import Animated, { Easing, FadeInDown, useReducedMotion } from "react-native-reanimated";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { apiFetch, assetUrl } from "@/api/client";
import type { MobileProfileResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { LaoshiSpeechBubble } from "@/components/LaoshiSpeechBubble";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

type Dashboard = Omit<MobileProfileResponse, "recentAttempts"> & {
  recentAttempts: (MobileProfileResponse["recentAttempts"][number] & { expiresAt?: string })[];
};

function CourseProgress({ label, completed, total }: { label: string; completed: number; total: number }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: Math.max(1, total), now: completed }} style={styles.courseBar}>
      <View style={[styles.courseFill, { width: `${100 * completed / Math.max(1, total)}%` }]} />
    </View>
  );
}

function DashboardLink({ label, onPress, light = false, hint }: {
  label: string; onPress: () => void; light?: boolean; hint?: string;
}) {
  const color = light ? PAPER_THEME.ink : PAPER_THEME.vermilion[600];
  return (
    <Pressable accessibilityRole={light ? "button" : "link"} accessibilityLabel={label} accessibilityHint={hint}
      onPress={onPress} style={({pressed}) => [styles.cta, light && styles.lightCta, pressed && styles.pressedCta]}>
      <Text style={[styles.ctaText, { color }]}>{label}</Text>
      <ArrowUpRight color={color} size={16} accessible={false} />
    </Pressable>
  );
}

export default function LearningDashboard() {
  const reduced = useReducedMotion();
  const router = useRouter();
  const { isConfigured, isLoaded, isSignedIn, userId, firstName, getToken } = useMandarioAuth();
  const signedIn = isLoaded !== false && isSignedIn && Boolean(userId);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["mobile-profile", userId],
    enabled: signedIn,
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new Error("Sign in again to load your learning dashboard.");
      const result = await apiFetch<Dashboard>("/api/mobile/profile", { token });
      if (!result?.metrics || !Array.isArray(result.recentAttempts) || (result.user?.id && result.user.id !== userId)) {
        throw new Error("Your saved learning data is unavailable.");
      }
      return result;
    },
  });
  const profile = signedIn && data?.fullAccess !== false ? data : undefined;
  const summary = profile?.summary;
  const goalTrack = summary?.progress.tracks.find(track => track.id === profile?.learningGoal?.trackId);
  const goalLesson = goalTrack?.resumeLesson;
  const targetDate = profile?.learningGoal?.targetDate
    ? new Date(profile.learningGoal.targetDate).toLocaleDateString("en", { dateStyle: "medium", timeZone: "UTC" })
    : null;
  const stats = profile?.metrics;
  const metrics = [
    {
      label: "Completed exams",
      value: stats ? String(stats.completedExams) : "—",
    },
    {
      label: "Average score",
      value:
        stats?.averageScore == null
          ? "—"
          : `${Math.round(stats.averageScore)}%`,
    },
    {
      label: "Best score",
      value: stats?.bestScore == null ? "—" : `${Math.round(stats.bestScore)}%`,
    },
    {
      label: "Active attempts",
      value: stats ? String(stats.activeAttempts) : "—",
    },
  ];

  const resume = profile?.resumeAttempt;
  const resumeExpired = !!resume && Date.parse(resume.expiresAt) <= Date.now();
  const nextExam = profile?.nextExam;
  const masteredWords = stats?.masteredWords;
  const featuredTitle = resume?.examTitle ?? nextExam?.title ?? "Find your next challenge";
  const featuredCopy = resume
    ? resumeExpired ? "Your timed attempt has ended. Open it to finalize your results." : "Continue your timed attempt before its deadline."
    : nextExam ? "This exam is available to you and ready to start." : "Browse the HSK collection or check your access to more practice.";
  const featuredAction = resume ? resumeExpired ? "Finalize results" : "Resume exam" : nextExam ? "Open exam" : "Explore HSK exams";

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <Image
        source={{
          uri: assetUrl("/images/mandario/profile-ink-landscape.webp"),
        }}
        style={styles.backdrop}
        accessibilityLabel=""
        contentFit="cover"
      />
      <View style={styles.backdropWash} pointerEvents="none" />

      <DashboardHeader />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.kicker}>YOUR LEARNING DASHBOARD</Text>
          <Text accessibilityRole="header" style={styles.title}>
            {signedIn ? firstName ? "Welcome, " + firstName + "." : "Welcome back." : "Your study space"}
          </Text>
        </View>
        {(!signedIn || isError || data?.fullAccess === false) && (
          <LaoshiSpeechBubble message={
            isLoaded === false ? "Checking your account…"
              : !signedIn && !isConfigured ? "Sign-in is unavailable in this preview. You’ll need to sign in before you can start learning."
              : !signedIn ? "Let’s pick up where you left off. Sign in to see your lessons, goals, and exam progress."
              : isError ? "Your latest progress is unavailable."
              : "Learning access is unavailable for this account."
          } />
        )}
        {isLoaded !== false && !signedIn && isConfigured && (
          <Pressable accessibilityRole="button" style={styles.signInBtn}
            onPress={() => router.push({ pathname: "/(auth)/sign-in", params: { returnTo: "/learn/dashboard" } })}>
            <Text style={styles.signInText}>Sign in to Mandario</Text>
          </Pressable>
        )}
        {signedIn && data?.fullAccess === false && <Pressable accessibilityRole="link" style={styles.action}
          onPress={() => router.push("/(tabs)/profile")}>
          <Text style={styles.link}>Check account access →</Text>
        </Pressable>}
        {signedIn && isError && (
          <Pressable accessibilityRole="button" onPress={() => void refetch()}>
            <Text style={styles.link}>
              {profile
                ? "Showing your last saved progress. "
                : "Couldn’t load your dashboard. "}
              Try again
            </Text>
          </Pressable>
        )}
        {signedIn && data?.fullAccess !== false && (
          <View style={styles.shortcuts}>
            {([
              ["Your progress", "/profile/progress", "Your progress, HSK readiness and exam history"],
              ["Review queue", "/profile/review", "Review queue, missed and flagged questions"],
              ["My Study Notes", "/profile/notes", "My Study Notes"],
              ["Lesson revision", "/learn/revision", "Lesson revision library"],
              ["Word Bank", "/vocabulary/word-bank", "Word Bank, saved words"],
            ] as const).map(([label, href, spokenLabel]) => (
              <Pressable key={href} accessibilityRole="link" accessibilityLabel={spokenLabel}
                style={styles.shortcut} onPress={() => router.push(href)}>
                <Text style={styles.shortcutText}>{label}</Text>
              </Pressable>
            ))}
          </View>
        )}
        {signedIn && isLoading && <ScreenSkeleton variant="dashboard" label="Loading your saved progress" />}
        {profile && (
          <>
            <View style={[styles.panel, styles.goalCard]}>
              <Text style={styles.goalKicker}>YOUR LEARNING GOAL</Text>
              <Text accessibilityRole="header" style={styles.goalTitle}>
                {profile.learningGoal ? "Complete " + (goalTrack?.title ?? profile.learningGoal.trackId) : "Choose your next learning goal"}
              </Text>
              {!profile.learningGoal && (
                <LaoshiSpeechBubble message="Choose a course you’d like to finish. I’ll help you keep track, one lesson at a time." />
              )}
              {goalTrack && goalTrack.totalLessons > 0 && <>
                <Text style={styles.body}>
                  {goalTrack.completedLessons} of {goalTrack.totalLessons} lessons completed
                  {targetDate && " · Target " + targetDate}
                </Text>
                <CourseProgress label={goalTrack.title + " goal progress"} completed={goalTrack.completedLessons} total={goalTrack.totalLessons} />
                {goalTrack.completedLessons === goalTrack.totalLessons
                  ? <LaoshiSpeechBubble mood="clap" message="You’ve completed your course goal. Ready to choose your next course?" />
                  : goalLesson && <Pressable accessibilityRole="link" style={styles.textAction}
                    onPress={() => router.push({ pathname: "/learn/[slug]", params: { slug: goalLesson.slug } })}>
                    <Text style={styles.progressLink}>Continue with {goalLesson.title} →</Text>
                  </Pressable>}
              </>}
              {targetDate && !goalTrack?.totalLessons && <Text style={styles.body}>Target {targetDate}</Text>}
              <Pressable accessibilityRole="button" style={styles.goalButton} onPress={() => router.push("/profile/goal")}>
                <Text style={styles.goalButtonText}>{profile.learningGoal ? "Edit goal" : "Create a goal"}</Text>
              </Pressable>
            </View>
            {summary && (
              <>
                <View style={styles.progressHeading}>
                  <Text accessibilityRole="header" style={styles.progressTitle}>Your learning progress</Text>
                  <Text style={styles.body}>
                    {summary.progress.completedLessons} of {summary.progress.totalLessons} lessons completed · {summary.progress.completedSteps} learning steps finished
                  </Text>
                  <Pressable style={styles.textAction} accessibilityRole="link" onPress={() => router.push("/profile/progress")}>
                    <Text style={styles.progressLink}>View your progress →</Text>
                  </Pressable>
                </View>
                <View style={styles.courses}>
                  {summary.progress.tracks.map(track => (
                    <View key={track.id} style={[styles.panel, styles.paperCard, styles.courseCard]}>
                      <Text accessibilityRole="header" style={styles.courseTitle}>{track.title}</Text>
                      <Text style={styles.body}>
                        <Text style={styles.completedCount}>{track.completedLessons}</Text> / {track.totalLessons} lessons
                      </Text>
                      <CourseProgress label={track.title + " completed lessons"} completed={track.completedLessons} total={track.totalLessons} />
                      <Text style={styles.body}>{track.completedSteps} of {track.totalSteps} steps completed</Text>
                      <Pressable accessibilityRole="link" style={styles.textAction}
                        accessibilityHint={"Opens " + track.title}
                        onPress={() => router.push(track.resumeLesson
                          ? { pathname: "/learn/[slug]", params: { slug: track.resumeLesson.slug } }
                          : { pathname: "/learn/books", params: { track: track.id } })}>
                        <Text style={styles.progressLink}>
                          {track.resumeLesson
                            ? (track.inProgress ? "Resume · " : "Start · ") + track.resumeLesson.title
                            : "Revisit this course"} →
                        </Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              </>
            )}
            <View style={styles.metricsGrid}>
              {metrics.map(({label, value}) => (
                <Animated.View key={label} style={styles.metricCard}
                  entering={reduced ? undefined : FadeInDown.duration(800).delay(100)
                    .easing(Easing.out(Easing.cubic)).withInitialValues({
                      opacity: 0, transform: [{ translateY: 30 }],
                    })}>
                  <View style={StyleSheet.absoluteFill} pointerEvents="none"
                    accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                    <Svg width="100%" height="100%">
                      <Defs>
                        <LinearGradient id="metricGlow" x1="0%" y1="0%" x2="100%" y2="100%">
                          <Stop offset="0" stopColor="#E44747" />
                          <Stop offset="0.52" stopColor="#F3B6B6" />
                          <Stop offset="1" stopColor="#C93636" />
                        </LinearGradient>
                      </Defs>
                      <Rect width="100%" height="100%" rx={RADII.lg} fill="url(#metricGlow)" />
                    </Svg>
                  </View>
                  <View style={styles.metricInner}>
                    <Text style={styles.metricValue}>{value}</Text>
                    <Text style={styles.metricLabel}>{label}</Text>
                  </View>
                </Animated.View>
              ))}
            </View>

            <View style={styles.featuredCard}>
              <Text style={styles.featuredKicker}>KEEP MOVING</Text>
              <Text accessibilityRole="header" style={styles.featuredTitle}>{featuredTitle}</Text>
              <Text style={styles.featuredBody}>{featuredCopy}</Text>
              <DashboardLink light label={featuredAction} onPress={() => router.push(resume
                ? { pathname: "/exam/[slug]/attempt", params: { slug: resume.examSlug, attemptId: resume.id } }
                : nextExam ? { pathname: "/exam/[slug]", params: { slug: nextExam.slug } } : "/hsk-exams")} />
            </View>

            <View style={styles.webCard}>
              <BookOpen color={PAPER_THEME.jade[600]} size={25} accessible={false} />
              <Text accessibilityRole="header" style={styles.webCardTitle}>Vocabulary practice</Text>
              <Text style={styles.webCardBody}>
                {typeof masteredWords === "number"
                  ? `${masteredWords} ${masteredWords === 1 ? "word" : "words"} at mastery level 5. Keep practicing to strengthen recall.`
                  : "Practice with flashcards, pronunciation, and recall quizzes."}
              </Text>
              <DashboardLink label="Open vocabulary" onPress={() => router.push("/(tabs)/vocabulary")} />
            </View>

            {profile.learningPath && (
              <View style={styles.path}>
                <View style={styles.pathIntro}>
                  <Text accessibilityRole="header" style={styles.sectionTitle}>Your HSK learning path</Text>
                  <Text style={styles.webCardBody}>Track completed exams at each level. Choose the level that fits your studies.</Text>
                </View>
                {profile.learningPath.map(({level, completed, total, nextSlug}) => (
                  <View key={level} style={styles.webCard}>
                    <Text accessibilityRole="header" style={styles.webCardTitle}>HSK {level}</Text>
                    <Text style={styles.webCardBody}>
                      {total ? `${completed} of ${total} available exams completed` : "No exams currently available to you"}
                    </Text>
                    {total > 0 && (
                      <View accessible accessibilityRole="progressbar" accessibilityLabel={`HSK ${level} exam completion`}
                        accessibilityValue={{ min: 0, max: total, now: completed }} style={styles.progressTrack}>
                        <View style={[styles.progressFill, { width: `${(100 * completed) / total}%` }]} />
                      </View>
                    )}
                    <DashboardLink label={nextSlug ? "Next exam" : "Browse exams"} hint={`HSK ${level}`}
                      onPress={() => router.push(nextSlug
                        ? { pathname: "/exam/[slug]", params: { slug: nextSlug } }
                        : "/hsk-exams")} />
                  </View>
                ))}
              </View>
            )}

            <View style={styles.webCard}>
              <View style={styles.historyHeader}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>Recent quizzes and exams</Text>
                <DashboardLink label="Full history" onPress={() => router.push("/profile/progress")} />
              </View>
              {!profile.recentAttempts.length
                ? <LaoshiSpeechBubble message="Start a quiz or exam and you’ll see your attempt here." />
                : profile.recentAttempts.slice(0, 5).map(attempt => {
                  const inProgress = attempt.status === "IN_PROGRESS";
                  const expired = inProgress && !!attempt.expiresAt && Date.parse(attempt.expiresAt) <= Date.now();
                  const result = inProgress ? expired ? "Time ended · Results pending" : "In progress" : `${Math.round(attempt.score)}% · Completed`;
                  const date = (attempt.submittedAt ?? attempt.updatedAt)?.slice(0, 10);
                  return (
                    <View key={attempt.id} style={styles.historyRow}>
                      <Text style={styles.historyTitle}>{attempt.exam.title}</Text>
                      <Text style={styles.webCardBody}>{result}{date ? " · " + date : ""}</Text>
                      <DashboardLink label={!inProgress ? "Review results" : expired ? "Finalize results" : "Resume"}
                        hint={attempt.exam.title} onPress={() => router.push(inProgress
                          ? { pathname: "/exam/[slug]/attempt", params: { slug: attempt.exam.slug, attemptId: attempt.id } }
                          : { pathname: "/results/[attemptId]", params: { attemptId: attempt.id } })} />
                    </View>
                  );
                })}
            </View>
            <Text accessibilityRole="header" style={styles.sectionTitle}>More practice</Text>
            <View style={styles.secondaryLinks}>
              <Pressable accessibilityRole="link" style={styles.textAction} onPress={() => router.push("/vocabulary/progress")}>
                <Text style={styles.supportLink}>View vocabulary progress</Text>
              </Pressable>
              {!!summary?.due && <Pressable accessibilityRole="link" style={styles.textAction}
                onPress={() => router.push("/(tabs)/vocabulary?due=1")}>
                <Text style={styles.supportLink}>Review due words</Text>
              </Pressable>}
            </View>
            {summary && (
              <>
                <Pressable accessibilityRole="button" style={[styles.panel, styles.paperCard]} onPress={() => router.push("/quizzes")}>
                  <Text style={styles.courseTitle}>Quizzes &amp; checkpoints</Text>
                  <Text style={styles.body}>{summary.quizzes} completed attempts</Text>
                  <Text style={styles.progressLink}>Choose a quiz →</Text>
                </Pressable>
                <Pressable accessibilityRole="button" style={[styles.panel, styles.paperCard]} onPress={() => router.push("/hsk-exams")}>
                  <Text style={styles.courseTitle}>HSK mock exams</Text>
                  <Text style={styles.body}>{profile.metrics.completedExams} completed attempts</Text>
                  <Text style={styles.progressLink}>Explore exam papers →</Text>
                </Pressable>
                <Pressable accessibilityRole="button" style={[styles.panel, styles.paperCard]} onPress={() => router.push("/learn/listening")}>
                  <Text style={styles.courseTitle}>Listening Lab</Text>
                  <Text style={styles.body}>{summary.completedEpisodes} of {summary.totalEpisodes} episodes completed</Text>
                  {summary.latestListening && (
                    <Text style={styles.body}>{summary.latestListening.kind}: {summary.latestListening.correctCount} / {summary.latestListening.questionCount}</Text>
                  )}
                  {summary.speaking && (
                    <Text style={styles.body}>
                      Latest speaking practice: {summary.speaking.recorded} lines recorded · {summary.speaking.roles} roles practised. Participation, not pronunciation scoring.
                    </Text>
                  )}
                  <Text style={styles.progressLink}>Continue listening →</Text>
                </Pressable>
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: PAPER_THEME.bg,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  backdropWash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(250, 247, 242, 0.20)",
  },
  content: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.xl,
    paddingBottom: SPACING.xxxl + SPACING.lg,
    gap: SPACING.xl,
  },
  shortcuts: {
    flexDirection: "row", flexWrap: "wrap", columnGap: SPACING.xl, marginVertical: -SPACING.sm,
  },
  shortcut: { minHeight: 44, maxWidth: "100%", justifyContent: "center" },
  shortcutText: { fontFamily: FONTS.outfitBold, fontSize: 14, color: PAPER_THEME.vermilion[600] },
  header: {
    gap: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: PAPER_THEME.borderStrong,
    paddingBottom: SPACING.xl,
  },
  kicker: { fontFamily: FONTS.archivoBold, fontSize: 12, letterSpacing: 2.2, color: PAPER_THEME.vermilion[600] },
  title: { fontFamily: FONTS.archivoBlack, fontSize: 36, letterSpacing: -1, color: PAPER_THEME.ink },
  goalCard: {
    backgroundColor: PAPER_THEME.bg, borderColor: PAPER_THEME.jade[200],
    padding: SPACING.xl, gap: SPACING.lg, borderRadius: RADII.lg,
    shadowColor: PAPER_THEME.ink, shadowRadius: 3, shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 }, elevation: 1,
  },
  goalKicker: { fontFamily: FONTS.archivoBold, fontSize: 12, letterSpacing: 1.3, color: PAPER_THEME.jade[700] },
  goalTitle: { fontFamily: FONTS.archivoBold, fontSize: 24, color: PAPER_THEME.ink },
  goalButton: {
    alignSelf: "flex-start", alignItems: "center", justifyContent: "center",
    backgroundColor: PAPER_THEME.cardSolid, borderColor: PAPER_THEME.jade[700],
    borderWidth: 1, borderRadius: RADII.pill, minHeight: 44, paddingHorizontal: SPACING.xl, paddingVertical: SPACING.sm,
  },
  goalButtonText: { fontFamily: FONTS.outfitBold, fontSize: 14, color: PAPER_THEME.jade[700] },
  progressHeading: { gap: SPACING.sm, marginTop: SPACING.sm },
  progressTitle: { fontFamily: FONTS.serif, fontSize: 32, color: "#292b24" },
  textAction: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center" },
  progressLink: { fontFamily: FONTS.outfitSemiBold, fontSize: 16, lineHeight: 24, textDecorationLine: "underline", color: "#254e41" },
  body: { fontFamily: FONTS.outfit, fontSize: 16, lineHeight: 25, color: "#5e6258" },
  courses: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.lg },
  courseCard: { flexBasis: 232, flexGrow: 1, minWidth: 0 },
  paperCard: { backgroundColor: "#fffcf5", borderColor: "#d9d6c9", borderRadius: RADII.md, gap: SPACING.md },
  courseTitle: { fontFamily: FONTS.archivoBold, fontSize: 17, color: "#292b24" },
  completedCount: { fontFamily: FONTS.serif, fontSize: 32, lineHeight: 36, color: "#254e41" },
  courseBar: { height: 10, borderRadius: RADII.pill, backgroundColor: PAPER_THEME.border, overflow: "hidden" },
  courseFill: { height: "100%", backgroundColor: "#356a54" },
  panel: {
    backgroundColor: PAPER_THEME.cardSolid,
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    gap: 8,
  },
  sectionTitle: { color: PAPER_THEME.ink, fontFamily: FONTS.archivoBlack, fontSize: 24, letterSpacing: -0.4 },
  metricsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 14, marginBottom: SPACING.lg },
  metricCard: {
    flexBasis: "46%", flexGrow: 1, minWidth: 0, padding: 2.5, borderRadius: RADII.lg,
    backgroundColor: "#e44747", shadowColor: "#e44747", shadowRadius: 13,
    shadowOpacity: 0.42, shadowOffset: { width: 0, height: 2 }, elevation: 5,
  },
  metricInner: {
    flex: 1, minHeight: 110, borderRadius: RADII.lg - 2.5, padding: SPACING.lg,
    gap: SPACING.md, justifyContent: "space-between", backgroundColor: "#1a1a1c",
  },
  metricValue: { fontFamily: FONTS.archivoBlack, fontSize: 32, letterSpacing: -0.6, color: "#fff" },
  metricLabel: { fontFamily: FONTS.outfit, fontSize: 14, lineHeight: 19, color: "#d4d4d8" },
  featuredCard: {
    backgroundColor: PAPER_THEME.ink, borderRadius: RADII.lg, padding: SPACING.xxl, gap: SPACING.md,
  },
  featuredKicker: { fontFamily: FONTS.archivoBold, fontSize: 12, letterSpacing: 2.2, color: "#fdba74" },
  featuredTitle: { fontFamily: FONTS.archivoBold, fontSize: 24, letterSpacing: -0.3, color: PAPER_THEME.bg },
  featuredBody: { fontFamily: FONTS.outfit, fontSize: 15, lineHeight: 22, color: "#d4d4d8" },
  webCard: {
    borderWidth: 1, borderColor: "#e4e4e7", borderRadius: RADII.lg, padding: SPACING.xl, gap: SPACING.md,
    backgroundColor: "rgba(255, 255, 255, 0.86)", shadowColor: PAPER_THEME.ink,
    shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 2 }, elevation: 1,
  },
  webCardTitle: { fontFamily: FONTS.archivoBold, fontSize: 20, color: PAPER_THEME.ink },
  webCardBody: { fontFamily: FONTS.outfit, fontSize: 15, lineHeight: 22, color: PAPER_THEME.muted },
  cta: {
    alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: SPACING.sm,
    paddingVertical: SPACING.sm, minHeight: 44, maxWidth: "100%",
  },
  ctaText: { fontFamily: FONTS.outfitBold, fontSize: 15, flexShrink: 1 },
  lightCta: { marginTop: SPACING.sm, backgroundColor: PAPER_THEME.bg, paddingHorizontal: SPACING.xl, borderRadius: RADII.pill },
  pressedCta: { opacity: 0.78 },
  secondaryLinks: { flexDirection: "row", flexWrap: "wrap", columnGap: SPACING.lg, marginTop: -SPACING.md },
  supportLink: { fontFamily: FONTS.outfitSemiBold, fontSize: 14, color: PAPER_THEME.muted },
  path: { gap: SPACING.lg, marginTop: SPACING.md },
  pathIntro: { gap: SPACING.sm },
  progressTrack: {
    height: 7, borderRadius: RADII.pill, backgroundColor: PAPER_THEME.border, overflow: "hidden",
  },
  progressFill: { height: "100%", backgroundColor: PAPER_THEME.vermilion[500] },
  historyHeader: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: SPACING.lg, justifyContent: "space-between" },
  historyRow: { paddingTop: SPACING.lg, borderTopWidth: 1, borderTopColor: PAPER_THEME.border, gap: SPACING.xs },
  historyTitle: { fontFamily: FONTS.archivoBold, fontSize: 16, color: PAPER_THEME.ink },
  signInBtn: {
    backgroundColor: PAPER_THEME.vermilion[500],
    borderRadius: RADII.pill,
    paddingVertical: 15,
    alignItems: "center",
  },
  signInText: {
    fontFamily: FONTS.outfitSemiBold,
    fontSize: 15,
    color: "#ffffff",
  },
  action: {
    backgroundColor: PAPER_THEME.card,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: PAPER_THEME.borderStrong,
    paddingVertical: 14,
    alignItems: "center",
  },
  link: {
    fontFamily: FONTS.outfitSemiBold,
    fontSize: 15,
    color: PAPER_THEME.ink,
  },
});
