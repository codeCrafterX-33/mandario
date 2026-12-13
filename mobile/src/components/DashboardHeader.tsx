import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft } from "lucide-react-native";
import { StudyMenu } from "@/components/StudyMenu";
import { usePreviousPage } from "@/components/usePreviousPage";
import { FONTS, PAPER_THEME, SPACING } from "@/theme/tokens";

const title = "Learning Dashboard";

export function DashboardHeader() {
  const previous = usePreviousPage(title);
  const insets = useSafeAreaInsets();
  const paddingHorizontal = Math.max(SPACING.md, insets.left, insets.right);

  return (
    <View style={[styles.row, { paddingTop: insets.top + SPACING.sm, paddingHorizontal }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Back to ${previous.label}`}
        onPress={previous.goBack}
        style={styles.side}
      >
        <ChevronLeft size={24} color={PAPER_THEME.ink} />
      </Pressable>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      <View style={styles.side}>
        <StudyMenu color={PAPER_THEME.ink} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingBottom: SPACING.sm,
    backgroundColor: PAPER_THEME.bg,
    borderBottomWidth: 1,
    borderBottomColor: PAPER_THEME.border,
  },
  side: { width: 44, height: 44, justifyContent: "center", alignItems: "center" },
  title: { flex: 1, textAlign: "center", fontFamily: FONTS.serif, fontSize: 24, color: PAPER_THEME.ink },
});
