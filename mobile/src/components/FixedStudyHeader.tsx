import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StudyMenu } from "@/components/StudyMenu";
import { HeaderPainting } from "@/components/HeaderPainting";
import { HEADER_TARGET, FONTS, PAPER_THEME, SPACING } from "@/theme/tokens";

type Props = {
  color?: string;
  horizontalPadding?: number;
  maxWidth?: number;
  topPadding?: number;
  /** Opt in only when the route has no artwork behind its status area. */
  painting?: "paper" | "novu";
} & (
  | { title: string; titleSize?: number; children?: never }
  | { title?: never; titleSize?: never; children?: ReactNode }
);

const MENU_SIZE = HEADER_TARGET;

// Render as a sibling of the route's ScrollView, not as one of its rows.
export function FixedStudyHeader({
  children, title, titleSize = 22, color, horizontalPadding = SPACING.xl, maxWidth, topPadding = SPACING.sm, painting,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width, fontScale = 1 } = useWindowDimensions();
  const left = Math.max(horizontalPadding, insets.left ?? 0);
  const right = Math.max(horizontalPadding, insets.right ?? 0);
  const inset = Math.max(left, right);
  // If less than four em remain, let the title use the full line below the menu.
  const available = Math.min(maxWidth ?? width, width) - 2 * (inset + MENU_SIZE + SPACING.sm);
  const stacked = !!title && available < 4 * titleSize * fontScale;

  return (
    <View style={[styles.row, stacked && styles.stacked, {
      maxWidth,
      paddingTop: insets.top + topPadding,
      paddingLeft: title ? inset : left,
      paddingRight: title ? inset : right,
    }]}>
      {painting && <HeaderPainting paper={painting} />}
      {title ? (
        <>
          {!stacked && <View pointerEvents="none" accessible={false} style={styles.menuBalance} />}
          <Text accessibilityRole="header" style={[styles.title, stacked ? styles.fullTitle : styles.leading, { fontSize: titleSize }]}>
            {title}
          </Text>
        </>
      ) : <View style={styles.leading}>{children}</View>}
      <StudyMenu color={color} />
    </View>
  );
}

// Dark lesson and notebook headers share a single contextual return link.
export function StudyBackLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} style={styles.back}>
      <Text style={styles.backLabel}><Text style={styles.arrow}>←</Text> {label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { width: "100%", alignSelf: "center", flexDirection: "row", alignItems: "center", flexShrink: 0, gap: SPACING.sm },
  leading: { flex: 1, minWidth: 0 },
  stacked: { flexDirection: "column-reverse", alignItems: "flex-end", gap: 0 },
  menuBalance: { width: MENU_SIZE },
  fullTitle: { alignSelf: "stretch" },
  title: { fontFamily: FONTS.serif, color: PAPER_THEME.ink, textAlign: "center" },
  back: { alignSelf: "flex-start", justifyContent: "center", maxWidth: "100%", minWidth: HEADER_TARGET, minHeight: HEADER_TARGET },
  arrow: { fontSize: 22 },
  backLabel: { fontFamily: FONTS.outfitSemiBold, fontSize: 16, color: "#fff8ed" },
});
