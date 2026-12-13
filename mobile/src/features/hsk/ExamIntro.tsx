import React from "react";
import { Text, View, StyleSheet, Pressable } from "react-native";
import Animated, {
  Keyframe,
  Easing,
  useReducedMotion,
} from "react-native-reanimated";
import { FONTS } from "@/theme/tokens";

export function ExamIntro({ choose }: { choose: () => void }) {
  const reduced = useReducedMotion();
  const enter = (delay: number, title = false) =>
    reduced
      ? undefined
      : new Keyframe({
          0: {
            opacity: 0,
            transform: [
              { translateY: title ? 29 : 18 },
              { rotate: title ? "4deg" : "0deg" },
            ],
          },
          100: {
            opacity: 1,
            transform: [{ translateY: 0 }, { rotate: "0deg" }],
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          },
        })
          .duration(title ? 1100 : 900)
          .delay(delay);
  return (
    <View accessible={false}>
      <View
        accessibilityRole="header"
        accessible
        accessibilityLabel="HSK Exams"
      >
        {["HSK", "EXAMS"].map((word, row) => (
          <View key={word} style={{ flexDirection: "row", overflow: "hidden" }}>
            {[...word].map((c, i) => (
              <Animated.View
                key={i}
                entering={enter(250 + (row * 3 + i) * 55, true)}
              >
                <Text style={s.title}>{c}</Text>
              </Animated.View>
            ))}
            {!row && <Text style={[s.title, { fontSize: 23 }]}>®</Text>}
          </View>
        ))}
      </View>
      <Pressable accessibilityRole="button" onPress={choose} style={s.choose}>
        <Text style={s.label}>CHOOSE HSK LEVEL ↓</Text>
      </Pressable>
      {[
        "TIMED PRACTICE",
        "FOR LISTENING",
        "AND READING",
        "MASTER ALL",
        "HSK 1–6 LEVELS",
        "WITH AUDIO & PINYIN",
      ].map((line, i) => (
        <Animated.View
          key={line}
          entering={enter(850 + i * 70)}
          style={{ marginTop: i === 0 || i === 3 ? 10 : 0 }}
        >
          <Text
            style={[
              s.label,
              {
                fontFamily:
                  i === 0 || i === 4
                    ? FONTS.archivoBlack
                    : FONTS.archivoSemiBold,
              },
            ]}
          >
            {line}
          </Text>
        </Animated.View>
      ))}
    </View>
  );
}
const s = StyleSheet.create({
  title: {
    color: "white",
    fontFamily: FONTS.archivoBlack,
    fontSize: 48,
    lineHeight: 49,
    letterSpacing: -2,
  },
  label: { color: "white", fontFamily: FONTS.archivoBold, fontSize: 12 },
  choose: {
    alignSelf: "flex-end",
    backgroundColor: "#b63826",
    padding: 14,
    borderRadius: 24,
    marginTop: 8,
  },
});
