import React from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { FONTS } from "@/theme/tokens";
import { LaoshiMascot, type LaoshiMood } from "./LaoshiMascot";

export function LaoshiSpeechBubble({ message, celebrate, mood = celebrate ? "clap" : "tip" }: {
  message: string;
  celebrate?: boolean;
  mood?: LaoshiMood;
}) {
  const { width, fontScale } = useWindowDimensions();
  const compact = width <= 420 || fontScale > 1.25;
  const size = compact ? 54 : 68;

  return (
    <View accessible accessibilityRole={mood === "strict" ? "alert" : "text"} accessibilityLabel={"Logan Laoshi: " + message}
      style={[styles.row, { gap: compact ? 10 : 16 }]}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={[styles.teacher, { width: size, height: size }]}>
        <View style={{ transform: [{ scale: size / 48 }] }}>
          <LaoshiMascot compact mood={mood} />
        </View>
      </View>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={[styles.bubble, compact && styles.compact]}>
        <View pointerEvents="none" style={styles.tail} />
        <Text style={styles.name}>Logan Laoshi</Text>
        <Text style={styles.message}>{message}</Text>
      </View>
    </View>
  );
}

const paper = "#f0f5eb";
const border = "#b5cbb8";
const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start", minWidth: 0, alignSelf: "stretch" },
  teacher: { marginTop: 8, flexShrink: 0, alignItems: "center", justifyContent: "center" },
  bubble: {
    flex: 1, minWidth: 0, paddingVertical: 14, paddingHorizontal: 16,
    borderRadius: 16, borderWidth: 1, borderColor: border, backgroundColor: paper,
  },
  compact: { padding: 12, paddingVertical: 12, paddingHorizontal: 12 },
  tail: {
    position: "absolute", left: -7, top: 21, width: 12, height: 12,
    transform: [{ rotate: "45deg" }], backgroundColor: paper,
    borderLeftWidth: 1, borderBottomWidth: 1, borderColor: border,
  },
  name: { fontFamily: FONTS.outfitBold, fontSize: 13, color: "#254e41", marginBottom: 5 },
  message: { fontFamily: FONTS.outfit, fontSize: 15, lineHeight: 24, color: "#334438" },
});
