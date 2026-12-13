import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Stop,
  Rect,
} from "react-native-svg";
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  FadeInDown,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import { HskLevelArt } from "./HskLevelArt";
import { advanceDepth, depthPose, wrapLevel } from "./depthMotion";
import { FONTS, NOVU_THEME } from "@/theme/tokens";

const tiers = [
  "Foundation",
  "Elementary",
  "Intermediate",
  "Upper intermediate",
  "Advanced",
  "Mastery",
];
const hanzi = ["一", "二", "三", "四", "五", "六"];
const height = 470;
const bookHeight = 246;
const covers = [
  "#222b25",
  "#63362e",
  "#303c48",
  "#63362e",
  "#222b25",
  "#303c48",
];

function Book({
  index,
  width,
  position,
  active,
  onPress,
}: {
  index: number;
  width: number;
  position: SharedValue<number>;
  active: boolean;
  onPress: () => void;
}) {
  const bookWidth = Math.min(width * 0.48, 166);
  const style = useAnimatedStyle(() => {
    const pose = depthPose(index, position.value);
    return {
      pointerEvents:
        pose.depth > 4.5 || pose.depth < -0.7
          ? ("none" as const)
          : ("auto" as const),
      filter: [{ blur: pose.blur }],
      opacity: pose.opacity,
      zIndex: pose.layer,
      transform: [
        { translateX: (width * pose.x) / 100 - bookWidth / 2 },
        { translateY: (height * pose.y) / 100 - bookHeight / 2 },
        { scale: pose.scale },
        { rotateZ: "-7deg" },
      ],
    };
  });
  return (
    <Animated.View style={[styles.book, { width: bookWidth }, style]}>
      <View
        style={[styles.sheet, { left: 8, top: 9, backgroundColor: "#353b32" }]}
      />
      <View
        style={[styles.sheet, { left: 4, top: 5, backgroundColor: "#cec8ba" }]}
      />
      <View style={[styles.cover, { backgroundColor: covers[index] }]}>
        <View style={styles.artwork} pointerEvents="none">
          <HskLevelArt level={index + 1} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${active ? "Open" : "Explore"} HSK ${index + 1}: ${tiers[index]}`}
          accessibilityState={{ selected: active }}
          style={styles.bookCopy}
          onPress={onPress}
        >
          <Text style={styles.brand}>MANDARIO / EXAM STUDIO</Text>
          <Text style={styles.hanzi}>{hanzi[index]}</Text>
          <Text style={styles.title}>HSK {index + 1}</Text>
          <Text style={styles.bookTier}>{tiers[index]}</Text>
          <Text style={styles.bookFoot}>汉语水平考试 · {index + 1}</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

export function HskDepthExplorer({
  initialLevel = 1,
  onOpen,
}: {
  initialLevel?: number;
  onOpen: (level: number) => void;
}) {
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState(initialLevel - 1);
  const target = useSharedValue(initialLevel - 1);
  const position = useSharedValue(initialLevel - 1);
  const start = useSharedValue(initialLevel - 1);
  const reduced = useReducedMotion();
  const focused = useIsFocused();
  const ticker = useFrameCallback(({ timeSincePreviousFrame }) => {
    if (position.value !== target.value)
      position.value = advanceDepth(
        position.value,
        target.value,
        timeSincePreviousFrame ?? 16,
        reduced,
      );
    else if (Math.abs(position.value) > 24) {
      position.value = wrapLevel(position.value);
      target.value = position.value;
    }
  }, false);
  useEffect(() => {
    ticker.setActive(focused);
    return () => ticker.setActive(false);
  }, [ticker, focused]);
  useAnimatedReaction(
    () => wrapLevel(Math.round(position.value)),
    (level, previous) => {
      if (level !== previous) runOnJS(setActive)(level);
    },
  );
  function select(index: number) {
    const current = Math.round(target.value);
    const offset = wrapLevel(index - current);
    target.value = current + (offset > 3 ? offset - 6 : offset);
  }
  const pan = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .failOffsetY([-10, 10])
    .onStart(() => {
      start.value = target.value;
    })
    .onUpdate(({ translationX }) => {
      target.value = start.value + translationX / Math.max(150, width * 0.2);
    })
    .onFinalize(() => {
      target.value = Math.round(target.value);
    });
  return (
    <View style={styles.explorer}>
      <GestureDetector gesture={pan}>
        <View
          style={styles.stage}
          onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        >
          <Svg
            pointerEvents="none"
            width="100%"
            height="100%"
            style={StyleSheet.absoluteFill}
          >
            <Defs>
              <LinearGradient id="stone" x1="0%" y1="35%" x2="60%" y2="60%">
                <Stop offset="0" stopColor="#c8c9bf" />
                <Stop offset="1" stopColor="#e8e5df" />
              </LinearGradient>
              <RadialGradient id="glow" cx="70%" cy="85%" rx="55%" ry="55%">
                <Stop offset="0" stopColor="#f7f4ef" />
                <Stop offset="1" stopColor="#f7f4ef" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#stone)" />
            <Rect width="100%" height="100%" fill="url(#glow)" />
          </Svg>
          <View style={styles.intro} pointerEvents="none">
            <Text style={styles.kicker}>FIND YOUR NEXT CHALLENGE</Text>
            <Text style={styles.headline}>
              Six levels.{"\n"}One way forward.
            </Text>
          </View>
          {width > 0 &&
            tiers.map((tier, index) => (
              <Book
                key={tier}
                index={index}
                width={width}
                active={active === index}
                position={position}
                onPress={() => {
                  if (
                    Math.abs(position.value - target.value) < 0.01 &&
                    wrapLevel(Math.round(position.value)) === index
                  )
                    onOpen(index + 1);
                  else select(index);
                }}
              />
            ))}
          <View style={styles.controls}>
            <Text accessibilityLiveRegion="polite" style={styles.kicker}>
              LEVEL <Text style={{ fontSize: 24 }}>{active + 1}</Text> / 6
            </Text>
            <View style={{ flex: 1 }} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous HSK level"
              style={styles.control}
              onPress={() => {
                target.value = Math.round(target.value) - 1;
              }}
            >
              <Text>←</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next HSK level"
              style={styles.control}
              onPress={() => {
                target.value = Math.round(target.value) + 1;
              }}
            >
              <Text>→</Text>
            </Pressable>
          </View>
        </View>
      </GestureDetector>
      <View style={styles.tabs}>
        {tiers.map((tier, index) => (
          <Pressable
            key={tier}
            accessibilityRole="button"
            accessibilityState={{ selected: active === index }}
            style={[styles.tab, active === index && styles.selected]}
            onPress={() => select(index)}
          >
            <Text style={{ fontFamily: FONTS.archivo, fontSize: 13 }}>
              HSK {index + 1}
            </Text>
            <Text style={{ fontFamily: FONTS.mono, fontSize: 9 }}>{tier}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ backgroundColor: "#191c18", padding: 24, gap: 16 }}>
        <Text style={styles.light}>YOUR NEXT CHALLENGE</Text>
        <Animated.View
          key={active}
          entering={
            reduced
              ? undefined
              : FadeInDown.duration(400)
                  .easing(Easing.bezier(0, 0, 0.58, 1))
                  .withInitialValues({
                    opacity: 0,
                    transform: [{ translateY: 20 }],
                  })
          }
        >
          <Text
            style={[styles.light, { fontFamily: FONTS.archivo, fontSize: 28 }]}
          >
            <Text
              style={{ color: "#d9b892", fontSize: 46, fontFamily: FONTS.mono }}
            >
              {active + 1}{" "}
            </Text>
            HSK {active + 1}
          </Text>
          <Text style={[styles.light, { fontSize: 16 }]}>{tiers[active]}</Text>
        </Animated.View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View HSK ${active + 1} exams`}
          onPress={() => onOpen(active + 1)}
          style={{
            paddingVertical: 14,
            borderBottomWidth: 1,
            borderColor: "#bebeb1",
          }}
        >
          <Text style={[styles.light, { fontSize: 15 }]}>
            View HSK {active + 1} exams →
          </Text>
        </Pressable>
        <Text style={styles.light}>
          Drag horizontally or use the arrows to explore all six levels.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  explorer: {
    borderWidth: 1,
    borderColor: "#c9c7c0",
    borderRadius: 4,
    overflow: "hidden",
  },
  stage: { height, overflow: "hidden", backgroundColor: "#e0ded7" },
  intro: { position: "absolute", top: 30, left: 20, zIndex: 120, gap: 14 },
  kicker: {
    fontFamily: FONTS.mono,
    color: NOVU_THEME.ink,
    fontSize: 10,
    letterSpacing: 1,
  },
  headline: {
    fontFamily: FONTS.archivo,
    color: NOVU_THEME.ink,
    fontSize: 22,
    lineHeight: 24,
    letterSpacing: -1,
  },
  book: {
    position: "absolute",
    height: bookHeight,
    shadowOpacity: 0.22,
    shadowOffset: { width: 15, height: 28 },
    shadowRadius: 15,
    elevation: 6,
  },
  sheet: {
    position: "absolute",
    width: "100%",
    height: "100%",
    borderRadius: 8,
  },
  cover: {
    flex: 1,
    borderRadius: 3,
    borderTopRightRadius: 9,
    borderBottomRightRadius: 9,
    overflow: "hidden",
    borderLeftWidth: 7,
    borderLeftColor: "#242821",
  },
  artwork: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 40,
    bottom: 55,
    opacity: 0.45,
  },
  bookCopy: { flex: 1, paddingHorizontal: 12, justifyContent: "center" },
  brand: {
    fontFamily: FONTS.mono,
    color: "#ece8df",
    fontSize: 6,
    letterSpacing: 0.5,
  },
  hanzi: {
    position: "absolute",
    top: 65,
    right: 10,
    fontSize: 65,
    color: "#e7e1d78a",
  },
  title: {
    position: "absolute",
    bottom: 61,
    left: 12,
    fontFamily: FONTS.archivoBold,
    color: "#ece8df",
    fontSize: 32,
    letterSpacing: -1.8,
  },
  bookTier: {
    position: "absolute",
    bottom: 47,
    left: 12,
    fontFamily: FONTS.mono,
    color: "#ece8df",
    fontSize: 10,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  bookFoot: {
    position: "absolute",
    left: 18,
    right: 18,
    bottom: 17,
    borderTopWidth: 1,
    borderColor: "#ffffff40",
    paddingTop: 10,
    fontFamily: FONTS.mono,
    color: "#e7e1d7",
    fontSize: 9,
  },
  controls: {
    position: "absolute",
    bottom: 24,
    left: 20,
    right: 20,
    zIndex: 120,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  tabs: { flexDirection: "row", flexWrap: "wrap" },
  tab: {
    width: "33.333%",
    height: 65,
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    borderWidth: 0.5,
    borderColor: "#c9c7c0",
  },
  control: {
    borderRadius: 22,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#777970",
  },
  selected: { backgroundColor: "#e44747" },
  light: { fontFamily: FONTS.mono, color: "#e9e6e1", fontSize: 11 },
});
