import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { HskLevelArt } from "@/features/hsk/HskLevelArt";
import { FONTS, RADII } from "@/theme/tokens";

export type HskLevelCardData = {
  level: number;
  name: string;
  hanzi: string;
  tier: string;
  code: string;
  words: string;
  cefr: string;
};

export const HSK_LEVEL_CARDS: HskLevelCardData[] = [
  { level: 1, name: "HSK 1", hanzi: "一级", tier: "Foundations", code: "HSK 01", words: "150 words", cefr: "A1" },
  { level: 2, name: "HSK 2", hanzi: "二级", tier: "Daily Dialogue", code: "HSK 02", words: "300 words", cefr: "A2" },
  { level: 3, name: "HSK 3", hanzi: "三级", tier: "Intermediate Core", code: "HSK 03", words: "600 words", cefr: "B1" },
  { level: 4, name: "HSK 4", hanzi: "四级", tier: "Fluent Reading", code: "HSK 04", words: "1,200 words", cefr: "B2" },
  { level: 5, name: "HSK 5", hanzi: "五级", tier: "Idioms & Essays", code: "HSK 05", words: "2,500 words", cefr: "C1" },
  { level: 6, name: "HSK 6", hanzi: "六级", tier: "Mastery", code: "HSK 06", words: "5,000+ words", cefr: "C2" },
];

export function HskLevelCard3D({
  card,
  active,
  onPress,
}: {
  card: HskLevelCardData;
  active?: boolean;
  onPress: () => void;
}) {
  const pressed = useSharedValue(0);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 900 },
      { scale: 1 - pressed.value * 0.035 },
      { rotateX: `${pressed.value * 5}deg` },
      { rotateY: `${pressed.value * -6}deg` },
    ],
  }));

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => {
        pressed.value = withSpring(1, { damping: 16, stiffness: 260 });
      }}
      onPressOut={() => {
        pressed.value = withSpring(0, { damping: 16, stiffness: 260 });
      }}
    >
      <Animated.View
        style={[
          styles.card,
          active && styles.cardActive,
          animStyle,
        ]}
      >
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <HskLevelArt level={card.level} />
        </View>

        <View style={styles.content}>
          <View style={styles.topRow}>
            <View style={styles.badge}>
              <View style={styles.dot} />
              <Text style={styles.badgeText}>
                {card.code} · {card.hanzi}
              </Text>
            </View>
            <Text style={styles.brand}>MANDARI●</Text>
          </View>

          <View>
            <Text style={styles.title}>{card.name}</Text>
            <Text style={styles.tier}>{card.tier}</Text>
          </View>

          <View style={styles.bottomRow}>
            <Text style={styles.meta}>
              {card.words} • {card.cefr}
            </Text>
            <Text style={styles.arrow}>↗</Text>
          </View>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 248,
    height: 158,
    borderRadius: RADII.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    backgroundColor: "#141210",
  },
  cardActive: {
    borderColor: "#ff5a1f",
    borderWidth: 2,
  },
  content: {
    flex: 1,
    padding: 14,
    justifyContent: "space-between",
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#ff5a1f",
  },
  badgeText: {
    fontFamily: FONTS.monoBold,
    fontSize: 9.5,
    color: "#ffffff",
  },
  brand: {
    fontFamily: FONTS.archivoBlack,
    fontSize: 9,
    letterSpacing: 1.4,
    color: "rgba(255,255,255,0.72)",
  },
  title: {
    fontFamily: FONTS.archivoBlack,
    fontSize: 26,
    color: "#ffffff",
  },
  tier: {
    fontFamily: FONTS.outfit,
    fontSize: 12,
    color: "rgba(255,255,255,0.75)",
  },
  bottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  meta: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    color: "rgba(255,255,255,0.72)",
  },
  arrow: {
    fontSize: 16,
    color: "#ff5a1f",
    fontWeight: "700",
  },
});
