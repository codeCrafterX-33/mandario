import React, { useEffect, useState } from "react";
import { AccessibilityInfo, AppState, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import Animated, {
  useAnimatedStyle, useFrameCallback, useReducedMotion, useSharedValue,
} from "react-native-reanimated";
import { FONTS, LITHO_THEME } from "@/theme/tokens";
import { LithoWord } from "./LithoWord";

export type MarqueeItem = { label: string; role: string; href: string; outline?: boolean };

export function LithoMarquee({
  items, reverse = false, durationMs = 30000, onPressItem, headline = false,
}: {
  items: MarqueeItem[]; reverse?: boolean; durationMs?: number;
  onPressItem: (href: string) => void; headline?: boolean;
}) {
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState == null || AppState.currentState === "active");
  const [reduced, setReduced] = useState(useReducedMotion());
  const [reader, setReader] = useState(false);
  const [width, setWidth] = useState(0);
  const [viewport, setViewport] = useState(0);
  const phase = useSharedValue(0);
  const pressed = useSharedValue(false);
  const manual = reduced || reader;

  useEffect(() => {
    let pending = true;
    const app = AppState.addEventListener("change", value => setActive(value === "active"));
    const motion = AccessibilityInfo?.addEventListener("reduceMotionChanged", setReduced);
    const speech = AccessibilityInfo?.addEventListener("screenReaderChanged", next => {
      pending = false;
      setReader(next);
    });
    AccessibilityInfo?.isScreenReaderEnabled?.().then(value => {
      if (pending) setReader(value);
    }).catch(() => {});
    return () => {
      pending = false;
      app.remove();
      motion?.remove();
      speech?.remove();
    };
  }, []);

  // Keep phase independent of font metrics so rotations and dynamic type
  // changes don't reset the row. Pause under a finger, not during scrolling.
  const ticker = useFrameCallback(({ timeSincePreviousFrame }) => {
    if (!timeSincePreviousFrame || pressed.value) return;
    phase.value = (phase.value + Math.min(100, timeSincePreviousFrame)) % durationMs;
  }, false);
  useEffect(() => {
    ticker.setActive(!manual && active && focused && width > 0);
    return () => ticker.setActive(false);
  }, [active, focused, manual, ticker, width]);
  const strip = useAnimatedStyle(() => {
    const progress = phase.value / durationMs;
    return { transform: [{ translateX: -width * (reverse ? 1 - progress : progress) }] };
  });

  const cycle = (copy: number) => (
    <View key={copy} style={styles.cycle}
      testID={copy === 0 ? "litho-cycle" : undefined}
      onLayout={copy === 0 ? e => setWidth(e.nativeEvent.layout.width) : undefined}
      accessibilityElementsHidden={copy !== 0} importantForAccessibility={copy ? "no-hide-descendants" : "auto"}>
      {items.map((item, i) => headline ? (
        <LithoWord key={i} label={item.label} size={60} outline={item.outline} />
      ) : (
        <View style={styles.item} key={item.label}>
          <Pressable accessible={copy === 0} accessibilityRole="button"
            accessibilityLabel={item.label + ", " + item.role}
            onPressIn={() => { pressed.value = true; }}
            onPressOut={() => { pressed.value = false; }}
            onPress={() => onPressItem(item.href)} style={styles.link}>
            <LithoWord label={item.label} size={46} outline={item.outline} />
            <Text style={styles.role}>{item.role}</Text>
            <Text style={styles.go}>go</Text>
          </Pressable>
          <View style={styles.dot} />
        </View>
      ))}
    </View>
  );
  // A single manually scrollable row keeps every destination reachable with
  // Reduce Motion or a screen reader, with no duplicate focus targets.
  if (manual) return <ScrollView horizontal style={styles.manual}>{cycle(0)}</ScrollView>;
  const count = width ? Math.ceil(viewport / width) + 1 : 1;
  return (
    <View style={styles.viewport} onLayout={e => setViewport(e.nativeEvent.layout.width)}>
      <Animated.View style={[styles.strip, strip]}>
        {Array.from({ length: count }, (_, i) => cycle(i))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  manual: { flexGrow: 0 },
  viewport: { overflow: "hidden" },
  strip: { flexDirection: "row", alignSelf: "flex-start", flexShrink: 0 },
  cycle: { flexDirection: "row", alignItems: "flex-start", flexShrink: 0, gap: 32, paddingRight: 32 },
  item: { flexDirection: "row", flexShrink: 0, gap: 32 },
  dot: { width: 8, height: 8, marginTop: 24, borderRadius: 4, backgroundColor: LITHO_THEME.text },
  link: { alignItems: "center", gap: 6 },
  role: { fontFamily: FONTS.outfit, fontSize: 15, color: LITHO_THEME.muted },
  go: { fontFamily: FONTS.outfitBold, fontSize: 15, color: LITHO_THEME.text, padding: 4 },
});
