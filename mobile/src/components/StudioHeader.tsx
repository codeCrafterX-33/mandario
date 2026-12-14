import { StudyMenu } from "@/components/StudyMenu";
import { HeaderPainting } from "@/components/HeaderPainting";
import React from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { usePreviousPage } from "./usePreviousPage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft } from "lucide-react-native";
import { HEADER_TARGET, FONTS, LITHO_THEME, NOVU_THEME, PAPER_THEME, SPACING } from "@/theme/tokens";

type Props = {
  eyebrow?: string;
  title: string;
  /** Announce the complete name when the visible navigation title is abbreviated. */
  titleLabel?: string;
  /** Return to this destination even when the studio was opened via a deep link. */
  backTarget?: { routeName: string; label: string; goBack: () => void };
  variant?: "paper" | "novu" | "litho";
  transparent?: boolean;
  /** Retain a solid bar on screens with their own full-bleed paper treatment. */
  plain?: boolean;
  right?: React.ReactNode;
};

export function StudioHeader({ eyebrow, title, titleLabel, backTarget, variant = "paper", transparent, plain, right }: Props) {
  const previous = usePreviousPage(title);
  const backLabel = backTarget?.label ?? previous.label;
  const goBack = backTarget && previous.routeName !== backTarget.routeName ? backTarget.goBack : previous.goBack;
  const insets = useSafeAreaInsets();
  const { width, fontScale = 1 } = useWindowDimensions();
  const paddingHorizontal = Math.max(SPACING.md, insets.left ?? 0, insets.right ?? 0);
  const sideWidth = right ? 2 * CONTROL_SIZE + SPACING.sm : CONTROL_SIZE;
  // Keep the title on the screen's centerline, even with a second action.
  // At large text sizes give it its own row rather than squeeze the controls.
  const stacked = width - 2 * (paddingHorizontal + sideWidth + SPACING.sm) < 140 * fontScale;
  // On small screens, the vermilion label can reach the ink at the edges.
  const quietPrint = stacked || width < 360 * fontScale || insets.top < SPACING.lg;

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

  const heading = (
    <View style={stacked ? styles.stacked : styles.inline}>
      {eyebrow ? (
        <Text style={[styles.eyebrow, { color: palette.eyebrow }]}>{eyebrow}</Text>
      ) : null}
      <Text
        accessibilityRole="header"
        accessibilityLabel={titleLabel}
        style={[
          styles.title,
          { color: palette.title, fontFamily: variant === "novu" ? FONTS.archivoBold : FONTS.serif },
        ]}
      >
        {title}
      </Text>
    </View>
  );

  return (
    <View
      style={[
        styles.wrap,
        {
          paddingTop: insets.top + SPACING.sm,
          paddingHorizontal,
          backgroundColor: transparent ? "transparent" : palette.bg,
          borderBottomColor: palette.border,
        },
      ]}
    >
      {variant === "paper" && !transparent && !plain && <HeaderPainting quiet={quietPrint} />}
      <View style={styles.row}>
        <View style={{ width: stacked ? CONTROL_SIZE : sideWidth }}>
          <Pressable
            onPress={goBack}
            style={styles.iconSlot}
            accessibilityRole="button"
            accessibilityLabel={"Back to " + backLabel}
          >
            <ChevronLeft color={palette.icon} size={24} />
          </Pressable>
        </View>
        {stacked ? null : heading}
        <View style={[styles.actions, { width: sideWidth }]}>
          {right}
          <StudyMenu color={palette.icon} />
        </View>
      </View>
      {stacked ? heading : null}
    </View>
  );
}

const CONTROL_SIZE = HEADER_TARGET;

const styles = StyleSheet.create({
  wrap: { paddingBottom: SPACING.md, borderBottomWidth: 1 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: SPACING.sm },
  iconSlot: { width: CONTROL_SIZE, height: CONTROL_SIZE, alignItems: "center", justifyContent: "center" },
  actions: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  inline: { flex: 1, minWidth: 0, gap: 1 },
  stacked: { gap: 1 },
  eyebrow: {
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    textAlign: "center",
  },
  title: { fontSize: 22, textAlign: "center" },
});
