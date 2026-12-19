import { DailyIdiom } from "@/features/learn/DailyIdiom";
import { StudyPainting } from "@/components/StudyPainting";
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { LaoshiMessage } from "@/components/LaoshiMessage";
import { FixedStudyHeader } from "@/components/FixedStudyHeader";
import { useTabScrollInsets } from "@/components/tabClearance";
import { ContinueLearning } from "@/features/learn/ContinueLearning";
import { MiniCourseShelf } from "@/features/learn/MiniCourseShelf";
import { CourseChooser } from "@/features/learn/CourseChooser";
import { CourseTools } from "@/features/learn/CourseTools";
import { courseLibraryDestination } from "@/features/learn/courseRoutes";
import { useCourseLibrary } from "@/features/learn/useCourseLibrary";
import { FONTS, SPACING } from "@/theme/tokens";

export default function LearnScreen() {
  const { track, unit } = useLocalSearchParams<{ track?: string; unit?: string }>();
  const destination = courseLibraryDestination(track, unit);
  if (destination) return <Redirect href={destination} />;
  return <CourseLibrary />;
}

function CourseLibrary() {
  const router = useRouter();
  const tabInsets = useTabScrollInsets();
  const { data, isError, refetch, study } = useCourseLibrary();
  return (
    <View style={styles.root}>
      <StudyPainting page="learn" />
      <FixedStudyHeader title="Learn" maxWidth={1080} horizontalPadding={22} />
      <ScrollView {...tabInsets} contentContainerStyle={styles.content}>
        <ContinueLearning study={study} />
        <Pressable accessibilityRole="button" accessibilityLabel="Learning Dashboard"
          style={({ pressed }) => [styles.dashboard, pressed && styles.dashboardPressed]}
          onPress={() => router.push("/learn/dashboard")}>
          <View style={styles.dashboardContent}>
            <Text style={styles.dashboardTitle}>Learning Dashboard</Text>
            <Text style={styles.dashboardDetail}>Progress, goals, and review</Text>
          </View>
          <Text accessible={false} style={styles.dashboardTitle}>→</Text>
        </Pressable>
        <View style={styles.header}>
          <Text style={styles.label}>MANDARIO STUDY LIBRARY</Text>
          <Text style={styles.heading} accessibilityRole="header">Choose your Mandarin bookshelf</Text>
          <Text style={styles.body}>Pick a structured textbook track below to open its interactive 3D shelf, spoken tone labs, stroke practice, and real-world checkpoints.</Text>
          <Pressable accessibilityRole="button" style={styles.placement} onPress={() => router.push("/learn/placement")}>
            <Text style={styles.link}>Find my HSK level →</Text>
          </Pressable>
        </View>
        {isError && (
          <Pressable accessibilityRole="button" style={styles.placement} onPress={() => void refetch()}>
            <Text style={styles.link}>Couldn’t refresh lesson counts. Try again</Text>
          </Pressable>
        )}
        <CourseChooser tracks={data?.tracks} />
        <CourseTools showPracticeCards />
        <DailyIdiom />
        <MiniCourseShelf />
        <LaoshiMessage message="Pick Mandario HSK for real-world HSK 1–6 proficiency missions, or Elementary Comprehensive I for the 30-lesson university classroom progression." />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f7f1e3" },
  content: { maxWidth: 1080, width: "100%", alignSelf: "center", paddingHorizontal: 22, paddingTop: SPACING.lg, paddingBottom: 72, gap: 16 },
  dashboard: {
    minHeight: 44, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12,
    paddingHorizontal: 16, borderRadius: 14, borderWidth: 1, borderColor: "#c9b99d", backgroundColor: "#fffaf0",
  },
  dashboardPressed: { backgroundColor: "#f2e9d8" },
  dashboardContent: { flex: 1, gap: 3 },
  dashboardTitle: { fontFamily: FONTS.outfitBold, fontSize: 15, color: "#175a67" },
  dashboardDetail: { fontFamily: FONTS.outfit, fontSize: 13, color: "#5d5547" },
  header: { alignItems: "center", alignSelf: "center", maxWidth: 660, marginBottom: 28 },
  label: { fontFamily: FONTS.outfitBold, fontSize: 11, letterSpacing: 2.4, color: "#bd4938" },
  heading: { fontFamily: "Georgia", fontSize: 30, lineHeight: 34, color: "#241f18", textAlign: "center", marginTop: 10, marginBottom: 12 },
  body: { fontFamily: FONTS.outfit, fontSize: 15, lineHeight: 24, color: "#5d5547", textAlign: "center" },
  placement: { marginTop: 10, minHeight: 44, justifyContent: "center", borderWidth: 1, borderColor: "#d5cbb9", backgroundColor: "#fffaf0", borderRadius: 99, paddingHorizontal: 12 },
  link: { fontFamily: FONTS.outfitBold, textAlign: "center", fontSize: 13, color: "#28261f" },
});
