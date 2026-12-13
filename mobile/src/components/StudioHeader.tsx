import { StudyMenu } from "@/components/StudyMenu";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { usePreviousPage } from "./usePreviousPage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft } from "lucide-react-native";
import { FONTS, LITHO_THEME, NOVU_THEME, PAPER_THEME, SPACING } from "@/theme/tokens";

type Props = {
  eyebrow?: string;
  title: string;
  variant?: "paper" | "novu" | "litho";
  right?: React.ReactNode;
};

export function StudioHeader({ eyebrow, title, variant = "paper", right }: Props) {
  const previous = usePreviousPage(title);
  const insets = useSafeAreaInsets();

  const palette =
    variant === "litho"
      ? {
          bg: LITHO_THEME.header,
          border: LITHO_THEME.border,
          title: LITHO_THEME.text,
          eyebrow: LITHO_THEME.muted,
          icon: LITHO_THEME.text,
        }
      : variant === "novu"
        ? {
            bg: NOVU_THEME.bg,
            border: NOVU_THEME.line,
            title: NOVU_THEME.ink,
            eyebrow: NOVU_THEME.accent,
            icon: NOVU_THEME.ink,
          }
        : {
            bg: PAPER_THEME.bg,
            border: PAPER_THEME.border,
            title: PAPER_THEME.ink,
            eyebrow: PAPER_THEME.vermilion[600],
            icon: PAPER_THEME.ink,
          };

  return (
    <View
      style={[
        styles.wrap,
        {
          paddingTop: insets.top + SPACING.sm,
          backgroundColor: palette.bg,
          borderBottomColor: palette.border,
        },
      ]}
    >
      <Pressable
        onPress={previous.goBack}
        hitSlop={10}
        style={styles.backBtn}
        accessibilityRole="button"
        accessibilityLabel={"Back to " + previous.label}
      >
        <ChevronLeft color={palette.icon} size={19} />
        <Text
          numberOfLines={2}
          style={{ flexShrink: 1, fontFamily: FONTS.outfitSemiBold, fontSize: 14, color: palette.icon }}
        >
          {previous.label}
        </Text>
      </Pressable>
      <View style={styles.center}>
        {eyebrow ? (
          <Text style={[styles.eyebrow, { color: palette.eyebrow }]} numberOfLines={1}>
            {eyebrow}
          </Text>
        ) : null}
        <Text
          style={[
            styles.title,
            {
              color: palette.title,
              fontFamily: variant === "novu" ? FONTS.archivoBold : FONTS.serif,
            },
          ]}
          numberOfLines={1}
        >
          {title}
        </Text>
      </View>
      <View style={styles.right}>{right}<StudyMenu color={palette.icon} /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
    gap: SPACING.sm,
  },
  backBtn: {
    maxWidth: "40%",
    flexDirection: "row",
    minHeight: 44,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  center: {
    flex: 1,
    gap: 1,
  },
  eyebrow: {
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
  title: {
    fontSize: 22,
  },
  right: {
    flexDirection:"row",gap:8,
    alignItems: "center",
  },
});
