import { Image } from "expo-image";
import { useReducedMotion } from "react-native-reanimated";
import { useIsFocused } from "@react-navigation/native";
import React from "react";
import { AccessibilityInfo, Animated, AppState, Easing, StyleSheet } from "react-native";

const STRICT = require("../../assets/mascot/laoshi-strict.webp");
const TIP = require("../../assets/mascot/laoshi-tip.webp");
const CLAP_FRAMES = [
  require("../../assets/mascot/laoshi-clap-1.webp"),
  require("../../assets/mascot/laoshi-clap-2.webp"),
  require("../../assets/mascot/laoshi-clap-3.webp"),
  require("../../assets/mascot/laoshi-clap-4.webp"),
] as const;
// Keep the web pose order and 240 ms cadence. Layering the bundled frames
// avoids reloading the image source mid-animation and works offline.
const CLAP_SEQUENCE = [0, 1, 2, 1, 0, 3] as const;
const FRAME_MS = 240;

export type LaoshiMood = "tip" | "clap" | "strict";
type Feedback = { celebrate?: boolean; mood?: LaoshiMood };
const sparks = [
  { top: "10%", left: "14%", width: 8, height: 8, backgroundColor: "#b53a2a" },
  { top: "16%", right: "12%", width: 7, height: 7, backgroundColor: "#d4a24c" },
  { top: "42%", left: "8%", width: 5, height: 5, backgroundColor: "#d4a24c" },
  { top: "38%", right: "9%", width: 6, height: 6, backgroundColor: "#b53a2a" },
] as const;

export function LaoshiMascot({ celebrate, mood = celebrate ? "clap" : "tip", compact = false, size }: Feedback & { compact?: boolean; size?: number }) {
  const [reduced, setReduced] = React.useState(useReducedMotion());
  const focused = useIsFocused();
  const [appState, setAppState] = React.useState(AppState.currentState);
  const [motion] = React.useState(() => new Animated.Value(0));
  const [entry] = React.useState(() => new Animated.Value(0));
  const [shadow] = React.useState(() => new Animated.Value(0));
  const [sparkle] = React.useState(() => new Animated.Value(0));
  const [index, setIndex] = React.useState(0);
  const canAnimate = focused && !reduced && (appState == null || appState === "active");
  const clap = mood === "clap";

  React.useEffect(() => {
    const subscription = AppState.addEventListener("change", setAppState);
    const settings = AccessibilityInfo?.addEventListener("reduceMotionChanged", setReduced);
    return () => {
      subscription.remove();
      settings?.remove();
    };
  }, []);

  React.useEffect(() => {
    if (!canAnimate) return;
    const native = { useNativeDriver: true, isInteraction: false };
    const enter = Easing.bezier(0.22, 1, 0.36, 1);
    const pulse = (value: Animated.Value, duration: number) => {
      const options = { ...native, duration, easing: Easing.bezier(0.42, 0, 0.58, 1) };
      return Animated.loop(Animated.sequence([
        Animated.timing(value, { ...options, toValue: 1 }),
        Animated.timing(value, { ...options, toValue: 0 }),
      ]));
    };
    const animations = [
      Animated.timing(entry, { ...native, duration: 450, toValue: 1, easing: enter }),
      pulse(shadow, 480),
    ];
    if (clap) {
      animations.push(Animated.loop(Animated.timing(sparkle, {
        ...native, toValue: 1, duration: 1800, easing: Easing.linear,
      })));
    }
    animations.push(mood === "strict"
      ? Animated.timing(motion, { ...native, duration: 550, toValue: 1, easing: enter })
      : pulse(motion, clap ? 480 : 800));
    animations.forEach(animation => animation.start());
    return () => {
      animations.forEach(animation => animation.stop());
      [motion, entry, shadow, sparkle].forEach(value => value.setValue(0));
    };
  }, [canAnimate, clap, mood, motion, entry, shadow, sparkle]);

  React.useEffect(() => {
    if (!canAnimate || !clap) return;
    setIndex(0);
    const timer = setInterval(() => setIndex(i => (i + 1) % CLAP_SEQUENCE.length), FRAME_MS);
    return () => clearInterval(timer);
  }, [canAnimate, clap]);

  const activeFrame = canAnimate ? CLAP_SEQUENCE[index] : 1;
  const stage = mood === "strict" ? [
    { rotate: motion.interpolate({ inputRange: [0, 0.45, 1], outputRange: ["-3deg", "2.5deg", "0deg"] }) },
    { scale: motion.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0.95, 1.02, 1] }) },
  ] : [{ translateY: motion.interpolate({ inputRange: [0, 1], outputRange: [0, clap ? -4 : -3] }) }];
  return (
    <Animated.View accessible accessibilityRole="image" accessibilityLabel="Logan Laoshi"
      style={[styles.mascot, compact && styles.mascotCompact, size != null && { width: size, height: size }, canAnimate && {
        opacity: entry, transform: [
          { translateY: entry.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) },
          { scale: entry.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] }) },
        ],
      }]}
    >
      <Animated.View style={[styles.shadow, canAnimate && {
        opacity: shadow.interpolate({ inputRange: [0, 1], outputRange: [1, 0.72] }),
        transform: [{ scale: shadow.interpolate({ inputRange: [0, 1], outputRange: [1, 0.92] }) }],
      }]} />
      {clap && sparks.map((style, i) => {
        // Four phased sparkles share a single native clock.
        const pulse = (low: number, high: number) => sparkle.interpolate({
          inputRange: [0, 0.25, 0.5, 0.75, 1],
          outputRange: [0, 1, 2, 3, 4].map(k => low + (high - low) * (1 - Math.cos((k - i) * Math.PI / 2)) / 2),
        });
        return <Animated.View key={i} style={[style, styles.spark, canAnimate && {
          opacity: pulse(0.25, 0.95),
          transform: [{ scale: pulse(0.75, 1.15) }, { translateY: pulse(0, -4) }],
        }]} />;
      })}
      <Animated.View style={[StyleSheet.absoluteFill, canAnimate && { transform: stage }]}>
        {clap ? CLAP_FRAMES.map((source, frame) => (
          <Image key={frame} source={source} contentFit="contain"
            style={[styles.mascotFrame, { opacity: frame === activeFrame ? 1 : 0 }]} />
        )) : (
          <Image source={mood === "strict" ? STRICT : TIP} contentFit="contain" style={styles.mascotFrame} />
        )}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  mascot: {
    width: 82,
    height: 92,
    flexShrink: 0,
  },
  mascotCompact: {
    width: 48,
    height: 48,
  },
  spark: { position: "absolute", borderRadius: 10 },
  shadow: {
    position: "absolute", width: "48%", left: "26%", bottom: 2, height: 6, borderRadius: 100,
    backgroundColor: "rgba(40,38,31,0.15)",
  },
  mascotFrame: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },
});
