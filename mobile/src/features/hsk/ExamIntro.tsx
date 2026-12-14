import React, { useEffect, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import Svg, { Path } from "react-native-svg";
import { Text, View, StyleSheet, Pressable } from "react-native";
import Animated, {
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  Keyframe,
  Easing,
  useReducedMotion,
} from "react-native-reanimated";
import { FONTS, NOVU_THEME, SPACING } from "@/theme/tokens";

// Match novu-level-finger-tap and novu-level-tap-pulse in hsk-novu.css.
// One clock keeps the two contact pulses in sync even if frames drop.
const cycleMs = 1750;
const cycles = 3;
const fadeMs = 200;
const handCurve = Easing.bezierFn(0.35, 0, 0.25, 1);
const ringCurve = Easing.bezierFn(0, 0, 0.58, 1);
const handStops = [0, 16, 34, 44, 56, 68, 82, 100];
const ringStops = [0, 40, 45, 60, 65, 70, 88, 100];

function phase(time: number, stops: number[], ease: (x: number) => number) {
  "worklet";
  for (let i = 1; i < stops.length; i++) {
    if (time <= stops[i]) {
      const start = stops[i - 1];
      const span = stops[i] - start;
      return start + span * ease((time - start) / span);
    }
  }
  return 100;
}

function LevelTapHint({
  reduced,
  setDismissed,
}: {
  reduced: boolean;
  setDismissed: (dismissed: boolean) => void;
}) {
  const clock = useSharedValue(0);
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (reduced) {
      const timer = setTimeout(() => setDismissed(true), cycleMs * cycles + fadeMs);
      return () => clearTimeout(timer);
    }
    clock.set(0);
    opacity.set(1);
    clock.set(
      withRepeat(
        withTiming(100, { duration: cycleMs, easing: Easing.linear }),
        cycles,
        false,
        (finished) => {
          if (!finished) return;
          opacity.set(withTiming(0, { duration: fadeMs }, (faded) => {
            if (faded) runOnJS(setDismissed)(true);
          }));
        },
      ),
    );
    return () => {
      cancelAnimation(clock);
      cancelAnimation(opacity);
    };
  }, [clock, opacity, reduced, setDismissed]);

  const hand = useAnimatedStyle(() => {
    const t = phase(clock.get(), handStops, handCurve);
    return {
      opacity: opacity.get(),
      transform: [
        { translateX: interpolate(t, handStops, [10, 10, 5, -4, 4, -4, 10, 10]) },
        { translateY: interpolate(t, handStops, [14, 14, 7, -5, 5, -5, 14, 14]) },
        { rotate: `${interpolate(t, handStops, [-10, -10, -14, -22, -14, -22, -10, -10])}deg` },
        { scale: interpolate(t, handStops, [1, 1, 1.04, 0.88, 1.02, 0.88, 1, 1]) },
      ],
    };
  });
  const ring = useAnimatedStyle(() => {
    const t = phase(clock.get(), ringStops, ringCurve);
    return {
      opacity: interpolate(t, ringStops, [0, 0, 0.9, 0, 0, 0.9, 0, 0]),
      transform: [{ scale: interpolate(t, ringStops, [0.3, 0.3, 0.95, 2.1, 0.3, 0.95, 2.1, 2.1]) }],
    };
  });
  return (
    <Animated.View
      testID="hsk-level-tap-hint"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[s.hint, !reduced && hand]}
    >
      {!reduced && <Animated.View style={[s.ring, ring]} />}
      <Svg viewBox="0 0 28 32" width={24} height={27} fill="none">
        <Path
          d="M12 2.5C10.6 2.5 9.5 3.6 9.5 5V14.5L7.6 13.1C6.5 12.3 5 12.6 4.3 13.7C3.7 14.6 3.9 15.9 4.7 16.6L11.2 22.8C12.3 23.9 13.8 24.5 15.4 24.5H18.5C21.8 24.5 24.5 21.8 24.5 18.5V13.2C24.5 11.9 23.4 10.8 22.1 10.8C21.5 10.8 20.9 11 20.5 11.4C20.2 10.3 19.2 9.5 18 9.5C17.3 9.5 16.7 9.8 16.2 10.3C15.9 9.3 15 8.6 13.9 8.6C13.7 8.6 13.5 8.6 13.3 8.7V5C13.3 3.6 12.2 2.5 12 2.5Z"
          fill={NOVU_THEME.tapHand}
          stroke={NOVU_THEME.tapInk}
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M14.5 14V11.2M18 14.5V11.8M21.2 15.2V13.1"
          stroke={NOVU_THEME.tapInk}
          strokeWidth={1.5}
          strokeLinecap="round"
        />
      </Svg>
    </Animated.View>
  );
}

export function ExamIntro({ choose }: { choose: () => void }) {
  const reduced = useReducedMotion();
  const focused = useIsFocused();
  const [dismissed, setDismissed] = useState(false);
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
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          setDismissed(true);
          choose();
        }}
        style={s.choose}
      >
        <Text style={s.label}>CHOOSE HSK LEVEL ↓</Text>
        {focused && !dismissed && (
          <LevelTapHint reduced={reduced} setDismissed={setDismissed} />
        )}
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
  hint: {
    position: "absolute",
    right: -SPACING.sm,
    bottom: -SPACING.xl,
    shadowColor: NOVU_THEME.tapInk,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: SPACING.xs,
    shadowOpacity: 0.25,
  },
  ring: {
    position: "absolute",
    top: -SPACING.xs,
    left: 3,
    width: SPACING.lg,
    height: SPACING.lg,
    borderRadius: SPACING.sm,
    borderWidth: 2.5,
    borderColor: NOVU_THEME.tapRing,
  },
  choose: {
    alignSelf: "flex-end",
    backgroundColor: "#b63826",
    padding: 14,
    borderRadius: 24,
    marginTop: 8,
  },
});
