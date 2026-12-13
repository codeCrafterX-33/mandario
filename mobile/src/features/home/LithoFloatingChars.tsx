import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { FONTS, LITHO_THEME } from "@/theme/tokens";

const GLYPHS = [
  { char: "汉", top: 72, right: 24, size: 96, delay: 0 },
  { char: "学", top: 210, left: 18, size: 78, delay: 900 },
  { char: "通", top: 380, right: 32, size: 84, delay: 1800 },
] as const;

function FloatingGlyph({
  char,
  style,
  size,
  delay,
}: {
  char: string;
  style: { top: number; left?: number; right?: number };
  size: number;
  delay: number;
}) {
  const floatY = useSharedValue(0);

  useEffect(() => {
    floatY.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(-12, { duration: 3200, easing: Easing.inOut(Easing.ease) }),
          withTiming(0, { duration: 3200, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      ),
    );
  }, [floatY, delay]);

  const anim = useAnimatedStyle(() => ({
    transform: [{ translateY: floatY.value }],
  }));

  return (
    <Animated.Text
      style={[
        styles.glyph,
        style,
        { fontSize: size },
        anim,
      ]}
    >
      {char}
    </Animated.Text>
  );
}

/**
 * Lightweight ambient floating Hanzi constellation (汉, 学, 通)
 * mirroring LithoParticleCanvas chars with low GPU overhead.
 */
export function LithoFloatingChars() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {GLYPHS.map((g) => (
        <FloatingGlyph
          key={g.char}
          char={g.char}
          size={g.size}
          delay={g.delay}
          style={{
            top: g.top,
            ...("left" in g ? { left: g.left } : {}),
            ...("right" in g ? { right: g.right } : {}),
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  glyph: {
    position: "absolute",
    fontFamily: FONTS.serif,
    color: LITHO_THEME.text,
    opacity: 0.06,
  },
});
