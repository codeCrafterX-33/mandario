import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { categoryNames, miniCourseShelf, type MiniCourseCategory } from "../../../../lib/mini-course-catalog";
import { FONTS, PAPER_THEME, SPACING } from "@/theme/tokens";
import { useMiniCourseProgress } from "./useMiniCourseProgress";

export function CourseMasteryStamp({ title }: { title: string }) {
  return (
    <View accessible accessibilityLabel={`${title}, course mastered`} style={styles.seal}>
      <Text style={styles.sealTitle}>{title}</Text>
      <Text style={styles.sealLabel}>✓ COURSE MASTERED</Text>
    </View>
  );
}

export function MiniCourseShelf() {
  const router = useRouter();
  const { progress } = useMiniCourseProgress();
  const [category, setCategory] = useState<MiniCourseCategory>("Foundations");
  const { available, planned, masteredCount } = miniCourseShelf(category, progress.data?.progress);
  return (
    <View style={styles.stack}>
      <Text accessibilityRole="header" style={styles.heading}>Mini-courses</Text>
      {progress.data && <Text style={styles.count}>{masteredCount} {masteredCount === 1 ? "course" : "courses"} mastered</Text>}
      {progress.isError && <Pressable accessibilityRole="button" style={styles.filter} onPress={() => void progress.refetch()}>
        <Text style={styles.label}>Retry loading stamps</Text>
      </Pressable>}
      <View style={styles.filters}>
        {categoryNames.map(name => (
          <Pressable key={name} accessibilityRole="button" accessibilityState={{ selected: category === name }}
            onPress={() => setCategory(name)} style={[styles.filter, category === name && styles.active]}>
            <Text style={[styles.label, category === name && styles.activeText]}>{name}</Text>
          </Pressable>
        ))}
      </View>
      {available.map(({ course, stamps, mastered }) => (
        <Pressable key={course.id} accessibilityRole="link" onPress={() => router.push(`/learn/mini-courses/${course.id}`)}
          style={({ pressed }) => [styles.page, pressed && styles.pressed]}>
          <Text style={styles.title}>{course.title} →</Text>
          <Text style={styles.body}>{course.description}</Text>
          {progress.data && <Text style={styles.count}>{stamps.length} of {course.chapters.length} chapter stamps</Text>}
          {mastered && <CourseMasteryStamp title={course.title} />}
        </Pressable>
      ))}
      {planned.length > 0 && <View style={styles.page}>
        <Text accessibilityRole="header" style={styles.title}>Planned for {category}</Text>
        {planned.map(name => <Text key={name} style={styles.body}>{name}</Text>)}
      </View>}
    </View>
  );
}

const ink = PAPER_THEME.vermilion[700];
const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
  heading: { fontFamily: FONTS.serif, color: PAPER_THEME.ink, fontSize: 28 },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm },
  filter: { maxWidth: "100%", minHeight: 44, justifyContent: "center", backgroundColor: PAPER_THEME.bg, borderRadius: 22, borderWidth: 1, borderColor: PAPER_THEME.borderStrong, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm },
  active: { backgroundColor: ink },
  activeText: { color: PAPER_THEME.cardSolid },
  label: { fontFamily: FONTS.outfitBold, color: PAPER_THEME.ink, fontSize: 14 },
  page: { padding: SPACING.lg, gap: SPACING.sm, borderWidth: 1, borderColor: PAPER_THEME.borderStrong, borderRadius: 16, backgroundColor: PAPER_THEME.bg },
  pressed: { backgroundColor: PAPER_THEME.vermilion[50] },
  title: { fontFamily: FONTS.serif, fontSize: 24, color: PAPER_THEME.ink },
  body: { fontFamily: FONTS.outfit, fontSize: 15, lineHeight: 22, color: PAPER_THEME.ink },
  count: { fontFamily: FONTS.outfitBold, fontSize: 14, color: ink },
  seal: { alignSelf: "flex-start", maxWidth: "100%", padding: SPACING.sm, borderColor: ink, borderWidth: 2, borderRadius: 8 },
  sealTitle: { color: ink, fontFamily: FONTS.serif, fontSize: 20, textAlign: "center" },
  sealLabel: { color: ink, fontFamily: FONTS.outfitBold, fontSize: 12, textAlign: "center" },
});
