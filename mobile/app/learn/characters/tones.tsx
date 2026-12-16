import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ArrowDownRight, Minus, Square, Volume2 } from "lucide-react-native";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { withLearningAccess } from "@/auth/withLearningAccess";
import { useMandarioAudio } from "@/audio/useMandarioAudio";
import { SkeletonBar } from "@/components/ScreenSkeleton";
import { StudioHeader } from "@/components/StudioHeader";
import { StudyPainting } from "@/components/StudyPainting";
import { FONTS, PAPER_THEME as paper, RADII, SPACING as gap } from "@/theme/tokens";
import {
  createToneDrill, promptLabel, toneChoices, toneFeedback, toneStorageKey, type ToneDrillView,
} from "../../../../lib/tone-contrast";

export default withLearningAccess(ToneContrastScreen);

function Action({ label, press, playing, secondary }: {
  label: string; press: () => void; playing?: boolean; secondary?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={press}
      style={({ pressed }) => [s.action, secondary && s.secondary, pressed && s.pressed]}>
      {playing === undefined ? null : playing
        ? <Square size={18} color={paper.cardSolid} /> : <Volume2 size={20} color={paper.cardSolid} />}
      <Text style={[s.actionText, secondary && s.secondaryText]}>{label}</Text>
    </Pressable>
  );
}

function ToneContrastScreen() {
  const { userId } = useMandarioAuth();
  const { play, stop } = useMandarioAudio();
  const router = useRouter();
  const { bottom, left, right } = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const stacked = width - left - right < 380 * fontScale;
  const scroll = useRef<ScrollView>(null);
  const [view, setView] = useState<ToneDrillView | null>(null);
  const [drill] = useState(() => {
    const key = userId ? toneStorageKey(userId) : null;
    return createToneDrill({
      read: () => key ? AsyncStorage.getItem(key) : null,
      save: data => key ? AsyncStorage.setItem(key, data) : undefined,
      play: (url, onFinished, onError) => {
        // Empty text deliberately disables the device's spoken fallback.
        void play({ url, text: "", onFinished, onError });
        return stop;
      },
    }, setView);
  });
  useEffect(() => {
    void drill.open();
    return drill.close;
  }, [drill]);
  useFocusEffect(useCallback(() => {
    const sub = AppState.addEventListener("change", state => { if (state !== "active") drill.interrupt(); });
    return () => { sub.remove(); drill.interrupt(); };
  }, [drill]));
  const answer = view?.answer;
  const summary = view?.summary;
  const stage = view && [view.reviewing, view.step, !!answer, !!summary].join(":");
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [stage]);

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      <StudyPainting page="vocabulary" />
      <StudioHeader transparent title="Tone contrast"
        backTarget={{ label: "Character Lab", routeName: "learn/characters", goBack: () => router.replace("/learn/characters") }} />
      <ScrollView ref={scroll} contentContainerStyle={[s.content, {
        paddingHorizontal: Math.max(left, right, gap.lg), paddingBottom: bottom + gap.xxl,
      }]}>
        <View style={s.sheet}>
          {!view ? (
            <View accessible accessibilityRole="progressbar" accessibilityState={{ busy: true }}
              accessibilityLabel="Loading tone practice" style={s.loading}>
              <SkeletonBar w="40%" /><SkeletonBar w="85%" h={gap.xxl} />
              <SkeletonBar w="65%" h={48} color={paper.jade[200]} />
              <View style={[s.pair, stacked && s.stacked]}>
                {[1, 4].map(tone => <View key={tone} style={[s.choice, !stacked && s.half]}>
                  <SkeletonBar w="75%" /><SkeletonBar w="60%" />
                </View>)}
              </View>
            </View>
          ) : summary ? <>
            <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={s.title}>
              {summary.first} of {summary.total} correct on the first try
            </Text>
            {summary.retry !== null && <Text style={s.body}>
              Missed sounds: {summary.retry} of {summary.missed} correct on the latest retry.
            </Text>}
            {summary.missed > 0 && <Action press={drill.retry} label={`Practise missed sounds (${summary.missed})`} />}
            <Action press={drill.restart} secondary={summary.missed > 0} label="New round" />
          </> : <>
            <Text style={s.position} accessibilityLiveRegion="polite">
              {view.reviewing ? "Missed sounds" : "Listening"} · {view.step} of {view.count}
            </Text>
            <Text accessibilityRole="header" style={s.title}>
              {answer ? toneFeedback(answer).result : "Which tone do you hear?"}
            </Text>
            {answer
              ? <Text accessibilityLiveRegion="polite" style={s.body}>{toneFeedback(answer).cue}</Text>
              : <Action press={view.playing ? drill.interrupt : () => drill.play()}
                  label={promptLabel(view)} playing={!!view.playing} />}
            {view.error && <Text accessibilityRole="alert" style={s.error}>
              The recording couldn’t play. Check your connection and try again.
            </Text>}
            <View style={[s.pair, stacked && s.stacked]}>
              {toneChoices.map(({ tone, label, shape }, index) => {
                const take = answer?.pair[index];
                const target = answer?.item.tone === tone;
                const active = view.playing === tone;
                const disabled = !answer && !view.heard;
                const Contour = tone === 1 ? Minus : ArrowDownRight;
                const PlayerIcon = active ? Square : Volume2;
                const replay = active ? "Stop audio" : target ? "Replay" : "Compare";
                return (
                  <Pressable key={tone} accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }}
                    accessibilityLabel={take ? [replay, label, take.hanzi, take.pinyin, take.meaning].join(", ") : label + ", " + shape}
                    onPress={() => answer ? active ? drill.interrupt() : drill.play(tone) : drill.choose(tone)}
                    style={({ pressed }) => [s.choice, !stacked && s.half, target && s.current,
                      disabled && s.disabled, pressed && s.pressed]}>
                    <View style={s.line}>
                      <Contour size={20} color={paper.jade[700]} />
                      <Text style={s.label}>{label}</Text>
                    </View>
                    {take ? <>
                      <Text style={s.hanzi}>{take.hanzi}</Text>
                      <Text style={s.reading}>{take.pinyin}</Text>
                      <Text style={s.body}>{take.meaning}</Text>
                      <View style={[s.line, s.player]}>
                        <PlayerIcon size={18} color={paper.jade[700]} />
                        <Text style={s.secondaryText}>{replay}</Text>
                      </View>
                    </> : <Text style={s.body}>{shape}</Text>}
                  </Pressable>
                );
              })}
            </View>
            {answer ? (
              <Action press={drill.next} label={view.step === view.count ? "See results" : "Next sound"} />
            ) : <Text accessibilityLiveRegion="polite" style={s.body}>
              {view.heard ? "Choose the tone you heard." : "Listen first. Then choose the pitch you heard."}
            </Text>}
          </>}
          {view?.storageError && <Text accessibilityLiveRegion="polite" style={s.error}>
            This device can’t save your place. You can still finish this round.
          </Text>}
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: paper.bg },
  content: { paddingTop: gap.xxl, alignItems: "center" },
  sheet: { alignItems: "center", width: "100%", maxWidth: 600, gap: gap.xl, backgroundColor: paper.card,
    borderRadius: RADII.md, borderWidth: 1, borderColor: paper.borderStrong, paddingVertical: gap.xxl, paddingHorizontal: gap.lg },
  position: { fontSize: 14, fontWeight: "600", fontVariant: ["tabular-nums"], color: paper.vermilion[700], textAlign: "center" },
  title: { fontFamily: FONTS.serif, fontSize: 32, color: paper.ink, textAlign: "center" },
  body: { fontSize: 16, color: paper.muted, textAlign: "center" },
  action: { minHeight: 48, maxWidth: "100%", borderRadius: RADII.sm, flexDirection: "row",
    alignItems: "center", justifyContent: "center", gap: gap.sm, backgroundColor: paper.jade[700],
    paddingHorizontal: gap.xl, paddingVertical: gap.md },
  actionText: { flexShrink: 1, fontSize: 16, fontWeight: "700", color: paper.cardSolid, textAlign: "center" },
  secondary: { backgroundColor: "transparent" },
  secondaryText: { flexShrink: 1, fontSize: 16, fontWeight: "600", color: paper.jade[700], textAlign: "center" },
  pair: { width: "100%", flexDirection: "row", gap: gap.md },
  stacked: { flexDirection: "column" },
  half: { flex: 1, minWidth: 0 },
  choice: { minHeight: 96, alignItems: "center", justifyContent: "center", gap: gap.sm,
    paddingHorizontal: gap.sm, paddingVertical: gap.lg, borderWidth: 1, borderColor: paper.borderStrong,
    borderRadius: RADII.sm, backgroundColor: paper.bg },
  line: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: gap.sm },
  label: { flexShrink: 1, fontSize: 17, fontWeight: "700", color: paper.ink, textAlign: "center" },
  hanzi: { fontSize: 48, color: paper.ink, textAlign: "center" },
  reading: { fontSize: 20, fontWeight: "600", color: paper.ink },
  current: { backgroundColor: paper.jade[50], borderColor: paper.jade[700] },
  player: { paddingTop: gap.sm, marginTop: "auto" },
  pressed: { opacity: 0.78 },
  disabled: { borderStyle: "dashed" },
  error: { fontSize: 16, textAlign: "center", color: paper.vermilion[700] },
  loading: { gap: gap.xl, width: "100%", alignItems: "center" },
});
