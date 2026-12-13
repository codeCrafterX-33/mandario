import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StudyMenu } from "@/components/StudyMenu";
import { FONTS, SPACING } from "@/theme/tokens";

type Props = {
  children?: ReactNode;
  color?: string;
  horizontalPadding?: number;
  maxWidth?: number;
  topPadding?: number;
};

// Render as a sibling of the route's ScrollView, not as one of its rows.
export function FixedStudyHeader({ children, color, horizontalPadding = SPACING.xl, maxWidth, topPadding = SPACING.sm }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.row, {
      maxWidth,
      paddingTop: insets.top + topPadding,
      paddingLeft: Math.max(horizontalPadding, insets.left ?? 0),
      paddingRight: Math.max(horizontalPadding, insets.right ?? 0),
    }]}>
      <View style={styles.leading}>{children}</View>
      <StudyMenu color={color} />
    </View>
  );
}

// Dark lesson and notebook headers share a single contextual return link.
export function StudyBackLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} style={styles.back}>
      <Text style={styles.backLabel}>← {label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { width: "100%", alignSelf: "center", flexDirection: "row", alignItems: "center", flexShrink: 0, gap: SPACING.sm },
  leading: { flex: 1, minWidth: 0 },
  back: { alignSelf: "flex-start", justifyContent: "center", maxWidth: "100%", minHeight: 44 },
  backLabel: { fontFamily: FONTS.outfitSemiBold, fontSize: 16, color: "#fff8ed" },
});
