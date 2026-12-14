import React, { useCallback, useMemo, useRef } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { Volume1, Volume2, VolumeX } from "lucide-react-native";
import { LISTENING_THEME as lab, SPACING } from "@/theme/tokens";

const target = Platform.OS === "android" ? 48 : 44;
const radius = SPACING.md / 2;

function fraction(n: number) {
  "worklet";
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
}

type SliderProps = {
  value: number;
  label: string;
  valueText: string;
  step: number;
  disabled?: boolean;
  onPreview?: (value: number | null) => void;
  onCommit: (value: number) => void;
};

export function ConversationSlider(props: SliderProps) {
  const { label, valueText, disabled = false, step } = props;
  const value = fraction(props.value);
  const width = useSharedValue(0);
  const drag = useSharedValue<number | null>(null);
  // Keep the recognizers stable as the playhead advances under a finger.
  const latest = useRef<SliderProps | null>(props);
  React.useLayoutEffect(() => {
    latest.current = props;
    // A queued UI-thread callback can outlive the selected episode's player.
    return () => { latest.current = null; };
  });
  const preview = useCallback((next: number) => {
    const current = latest.current;
    if (current && !current.disabled) current.onPreview?.(next);
  }, []);
  const finish = useCallback((next: number | null) => {
    const current = latest.current;
    if (!current) return;
    current.onPreview?.(null);
    if (!current.disabled && next !== null) current.onCommit(next);
  }, []);

  // Keep touch tracking on the UI thread. Only notify JS at percentage boundaries.
  useAnimatedReaction(() => {
    const next = drag.get();
    return next === null ? null : Math.round(next * 100);
  }, (percent, previous) => {
    if (percent !== null && percent !== previous) runOnJS(preview)(percent / 100);
  });

  const gesture = useMemo(() => {
    const at = (x: number) => {
      "worklet";
      return fraction((x - radius) / Math.max(1, width.get() - 2 * radius));
    };
    const pan = Gesture.Pan().enabled(!disabled).maxPointers(1)
      .activeOffsetX([-4, 4]).failOffsetY([-8, 8])
      .onStart(event => { drag.set(at(event.x)); })
      .onUpdate(event => { drag.set(at(event.x)); })
      .onFinalize((event, success) => {
        if (drag.get() === null) return;
        drag.set(null);
        runOnJS(finish)(success && width.get() > 0 ? at(event.x) : null);
      });
    const tap = Gesture.Tap().enabled(!disabled).maxDistance(8)
      .onEnd((event, success) => {
        if (success && width.get() > 0) runOnJS(finish)(at(event.x));
      });
    return Gesture.Exclusive(pan, tap);
  }, [disabled, drag, finish, width]);

  const fill = useAnimatedStyle(() => ({ width: (drag.get() ?? value) * Math.max(0, width.get() - 2 * radius) }));
  const thumb = useAnimatedStyle(() => ({
    transform: [{ translateX: (drag.get() ?? value) * Math.max(0, width.get() - 2 * radius) }],
    backgroundColor: drag.get() === null ? lab.ink : lab.jade,
  }));

  return <GestureDetector gesture={gesture}>
    <View accessible accessibilityRole="adjustable" accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100), text: valueText }}
      accessibilityState={{ disabled }}
      accessibilityActions={disabled ? [] : [{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={({ nativeEvent: { actionName } }) => {
        if (actionName !== "increment" && actionName !== "decrement") return;
        const next = value + (actionName === "increment" ? step : -step);
        finish(fraction(Math.round(next * 1e6) / 1e6));
      }}
      onLayout={event => width.set(event.nativeEvent.layout.width)}
      style={[styles.slider, disabled && styles.dim]}>
      <View pointerEvents="none" style={styles.rail}>
        <Animated.View style={[styles.fill, fill]} />
      </View>
      <Animated.View pointerEvents="none" style={[styles.thumb, thumb]} />
    </View>
  </GestureDetector>;
}

type VolumeProps = {
  volume: number;
  muted: boolean;
  onVolumeChange: (value: number) => void;
  onToggleMute: () => void;
  disabled?: boolean;
};

export function ConversationVolume({ volume, muted, onVolumeChange, onToggleMute, disabled = false }: VolumeProps) {
  const level = muted ? 0 : fraction(volume);
  const Icon = level === 0 ? VolumeX : level < 0.5 ? Volume1 : Volume2;
  return <View style={styles.row}>
    <Pressable accessibilityRole="button" accessibilityLabel={level === 0 ? "Unmute episode" : "Mute episode"}
      accessibilityState={{ disabled }} disabled={disabled} onPress={onToggleMute}
      style={({ pressed }) => [styles.button, (disabled || pressed) && styles.dim]}>
      <Icon size={SPACING.xl} color={lab.ink} />
    </Pressable>
    <ConversationSlider label="Episode volume" value={level} step={0.1} disabled={disabled}
      valueText={level === 0 ? "Muted" : Math.round(level * 100) + "%"}
      onPreview={next => { if (next !== null) onVolumeChange(next); }} onCommit={onVolumeChange} />
  </View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", minWidth: target * 2 },
  button: { width: target, height: target, alignItems: "center", justifyContent: "center" },
  slider: { flex: 1, minWidth: target, height: target, justifyContent: "center" },
  rail: { height: SPACING.xs, marginHorizontal: radius, backgroundColor: lab.control, borderRadius: radius },
  fill: { height: "100%", backgroundColor: lab.ink, borderRadius: radius },
  thumb: { position: "absolute", left: 0, width: radius * 2, height: radius * 2, borderRadius: radius },
  dim: { opacity: 0.45 },
});
