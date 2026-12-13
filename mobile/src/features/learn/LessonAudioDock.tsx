import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronDown, Pause, Play, Volume2 } from "lucide-react-native";
import Animated, { FadeInDown, useReducedMotion } from "react-native-reanimated";
import type { LessonAudioPrompt, LessonPlayback } from "./useLessonPlayback";

export function LessonAudioDock({ prompt, playback }: {
  prompt: LessonAudioPrompt;
  playback: LessonPlayback;
}) {
  const { bottom } = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { start, cancel, phaseFor } = playback;
  const [minimized, setMinimized] = useState(false);
  const [rate, setRate] = useState<0.8 | 1>(1);
  const [count, setCount] = useState(0);
  const phase = phaseFor(prompt);
  const fetching = phase === "loading";
  const isPlaying = phase === "playing";
  const failed = phase === "failed";
  const { text, role } = prompt;

  useEffect(() => () => cancel({ text, role }), [cancel, text, role]);

  function togglePlayback() {
    if (fetching || isPlaying) cancel(prompt);
    else void start(prompt, rate, () => setCount(value => value + 1));
  }

  const label = fetching ? "Cancel loading" : isPlaying ? "Pause Audio" : failed ? "Retry audio" : prompt.label ?? "Hear it in Chinese";
  const enter = reduced ? undefined : FadeInDown.duration(220);
  return (
    <View pointerEvents="box-none" style={[styles.wrap, minimized && styles.floating, { paddingBottom: Math.max(bottom, 10) }]}>
      {minimized ? (
        <Animated.View entering={enter} style={styles.corner}>
          <Pressable accessibilityRole="button" accessibilityLabel="Open audio player" accessibilityState={{ expanded: false }}
            onPress={() => setMinimized(false)} style={styles.reopen}>
            <Volume2 size={24} color="#fff" />
          </Pressable>
        </Animated.View>
      ) : (
        <Animated.View entering={enter} style={styles.dock}>
          <View style={styles.row}>
            <Text style={styles.heading}>Mandarin audio</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Minimize audio player" accessibilityState={{ expanded: true }}
              onPress={() => setMinimized(true)} style={styles.minimize}>
              <ChevronDown size={20} color="#5b5245" />
            </Pressable>
          </View>
          <View style={styles.controls}>
            <Pressable accessibilityRole="button" onPress={togglePlayback} style={styles.play}>
              {fetching || isPlaying ? <Pause size={16} color="#fff" /> : <Play size={16} color="#fff" />}
              <Text style={styles.playText}>{label}</Text>
            </Pressable>
            <View style={[styles.row, styles.speedRow]}>
              <Text style={styles.meta}>Played {count} {count === 1 ? "time" : "times"}</Text>
              <View style={styles.rates}>
                <Text style={styles.meta}>Speed:</Text>
                {([0.8, 1] as const).map(value => (
                  <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: value === rate }}
                    onPress={() => setRate(value)} style={[styles.rate, value === rate && styles.selectedRate]}>
                    <Text style={[styles.rateText, value === rate && styles.playText]}>{value}x</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            {failed && <Text accessibilityLiveRegion="polite" style={styles.meta}>Audio couldn’t load. Try again.</Text>}
          </View>
          <Text style={styles.hint}>Listen to the Mandarin, then say it aloud</Text>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", maxWidth: 650, paddingHorizontal: 12, alignSelf: "center" },
  dock: { padding: 10, borderRadius: 18, borderWidth: 1, borderColor: "#d7cbb7", backgroundColor: "#fcf9f1", shadowColor: "#463622", shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  floating: { position: "absolute", bottom: 0, right: 0, width: "auto" },
  corner: { alignSelf: "flex-end" },
  reopen: { width: 56, height: 56, alignItems: "center", justifyContent: "center", borderRadius: 28, backgroundColor: "#c83f2b", borderWidth: 1, borderColor: "#a73727" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  heading: { color: "#28261f", fontWeight: "700", fontSize: 13, marginLeft: 5, flexShrink: 1 },
  minimize: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  controls: { backgroundColor: "#fdf5f1", borderColor: "#f5c7be", borderWidth: 1, borderRadius: 15, padding: 10, gap: 7 },
  play: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 44, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 40, backgroundColor: "#c43926" },
  playText: { color: "#fff", fontSize: 13, fontWeight: "700", flexShrink: 1 },
  speedRow: { flexWrap: "wrap" },
  rates: { flexDirection: "row", alignItems: "center", gap: 4, flexWrap: "wrap" },
  rate: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center", backgroundColor: "#fff", borderRadius: 44, paddingHorizontal: 5 },
  selectedRate: { backgroundColor: "#18181b" },
  rateText: { fontSize: 12, fontWeight: "700", color: "#41414a" },
  meta: { fontSize: 12, fontWeight: "600", color: "#56565e" },
  hint: { fontSize: 12, color: "#665e50", marginTop: 7, marginLeft: 5 },
});
