import React from "react";
import { Pressable, StyleSheet, Switch, Text, useWindowDimensions, View } from "react-native";
import { Flag, Grid, Volume2 } from "lucide-react-native";
import type { MobileAttemptResponse } from "@/api/types";
import { SkeletonBar } from "@/components/ScreenSkeleton";
import { StudioHeader } from "@/components/StudioHeader";
import { FONTS, HEADER_TARGET, PAPER_THEME as ink, RADII, SPACING as space } from "@/theme/tokens";

type Question = MobileAttemptResponse["questions"][number];

// These are the six published Elementary slugs. Never classify a mock paper by
// its display name or import the server registry (which includes answer keys).
export function elementaryUnit(slug?: string) {
  return /^elementary-1-unit-([1-6])-checkpoint$/.exec(slug ?? "")?.[1];
}

export function CheckpointHeader({ unit, fullTitle, clock }: { unit: string; fullTitle?: string; clock?: string }) {
  return <StudioHeader transparent title={`Unit ${unit} Checkpoint`} titleLabel={fullTitle}
    eyebrow={clock ? "Elementary I · " + clock : "Elementary I"} />;
}

export function useCheckpointLayout() {
  const { width, height, fontScale = 1 } = useWindowDimensions();
  return {
    compact: height < 740, stacked: width < 370 * fontScale, large: width < 260 * fontScale, fontScale,
    splitTools: Math.min(width, 600) < 510 * fontScale,
    splitHints: Math.min(width, 600) < 300 * fontScale,
  };
}

type Controls = {
  section: string;
  index: number;
  count: number;
  openNavigator: () => void;
  allowPinyin: boolean;
  showPinyin: boolean;
  togglePinyin: () => void;
  allowEnglish: boolean;
  showEnglish: boolean;
  toggleEnglish: () => void;
  flagged: boolean;
  toggleFlag: () => void;
  disabled: boolean;
};

function HintSwitch({ label, hint, checked, onPress }: {
  label: string; hint: string; checked: boolean; onPress: () => void;
}) {
  return <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityHint={hint}
    accessibilityState={{ checked }} onPress={onPress} style={({ pressed }) => [s.toggle, pressed && s.pressed]}>
    <Text style={s.label}>{label}</Text>
    <View style={s.switchBounds} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Switch accessible={false} value={checked} trackColor={{ true: ink.jade[600] }} />
    </View>
  </Pressable>;
}

export function CheckpointTools(props: Controls) {
  const { stacked, splitTools, splitHints } = useCheckpointLayout();
  const split = props.allowEnglish && props.allowPinyin ? splitTools : stacked;
  const name = props.section[0] + props.section.slice(1).toLowerCase();
  const position = `Question ${props.index + 1} of ${props.count}`;
  const flag = <Pressable accessibilityRole="button" accessibilityLabel="Flag for review" onPress={props.toggleFlag}
    accessibilityState={{ selected: props.flagged, disabled: props.disabled }} disabled={props.disabled}
    style={({ pressed }) => [s.flag, (pressed || props.disabled) && s.pressed]}>
    <Flag size={20} color={props.flagged ? ink.vermilion[700] : ink.ink}
      fill={props.flagged ? ink.vermilion[600] : "none"} />
  </Pressable>;
  return <View style={s.tools}>
    <View style={[s.toolRow, split && s.stacked]}>
      <View style={[s.toolRow, !split && s.fill]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Question navigator"
          accessibilityValue={{ text: name + ", " + position }} onPress={props.openNavigator}
          style={({ pressed }) => [s.navigator, s.fill, pressed && s.pressed]}>
          <Grid size={20} color={ink.ink} />
          <Text style={s.skill}>{name}</Text>
          <Text style={s.count}>{props.index + 1}/{props.count}</Text>
        </Pressable>
        {split && flag}
      </View>
      <View style={[s.actions, split && s.spread, splitHints && s.stacked]}>
        {props.allowPinyin && <HintSwitch label="Pinyin" hint="Show or hide pronunciation for the question and choices"
          checked={props.showPinyin} onPress={props.togglePinyin} />}
        {props.allowEnglish && <HintSwitch label="English" hint="Show or hide the question in English"
          checked={props.showEnglish} onPress={props.toggleEnglish} />}
        {!split && flag}
      </View>
    </View>
    <View style={s.track} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: props.count }, (_, step) => (
        <View key={step} style={[s.step, step <= props.index && s.progress]} />
      ))}
    </View>
  </View>;
}

type Round = {
  question: Question;
  selected?: number | string;
  english?: string;
  showPinyin: boolean;
  disabled: boolean;
  onPlay?: () => void;
  onSelect: (choice: number) => void;
};

// Elementary checkpoints contain text and optional recorded prompts only.
// Image, ruby and written-response papers keep the standard exam renderer.
export function CheckpointQuestion({ question, selected, showPinyin, english, disabled, onPlay, onSelect }: Round) {
  const { compact, stacked } = useCheckpointLayout();
  const passage = question.question.length > 24 || question.question.includes("\n");
  return <>
    <View style={[s.prompt, compact && s.compactPrompt]}>
      <Text accessibilityLanguage="zh-CN" style={[s.question, (stacked || passage) && s.sentence, passage && s.reading]}>
        {question.question}
      </Text>
      {showPinyin && !!question.pinyin && <Text style={[s.pinyin, !passage && s.center]}>{question.pinyin}</Text>}
      {!!english && <Text accessibilityLanguage="en" style={[s.english, !passage && s.center]}>{english}</Text>}
      {onPlay && <Pressable accessibilityRole="button" accessibilityLabel="Play listening audio" onPress={onPlay}
        style={({ pressed }) => [s.play, pressed && s.playPressed]}>
        <Volume2 size={20} color={ink.cardSolid} />
        <Text style={s.playText}>Play listening audio</Text>
      </Pressable>}
    </View>
    <View accessibilityRole="radiogroup" accessibilityLabel={question.question} style={s.choices}>
      {question.options.map((option, index) => {
        const checked = selected === index;
        const letter = String.fromCharCode(65 + index);
        const pinyin = question.presentation?.optionPinyin?.[index];
        return <Pressable key={index} accessibilityRole="radio" accessibilityLabel={letter + ". " + option}
          accessibilityState={{ checked, disabled }} disabled={disabled} onPress={() => onSelect(index)}
          style={({ pressed }) => [s.choice, compact && s.compactChoice, checked && s.chosen, pressed && s.pressed]}>
          <Text style={s.letter}>{letter}</Text>
          <View style={s.answer}>
            <Text accessibilityLanguage="zh-CN" style={s.option}>{option}</Text>
            {showPinyin && !!pinyin && <Text style={s.readingHint}>{pinyin}</Text>}
          </View>
          <View style={[s.radio, checked && s.marked]} />
        </Pressable>;
      })}
    </View>
  </>;
}

// Only the question area is pending. The real header and painting are already
// visible. The static placeholders never claim a time, selection or progress.
export function CheckpointSkeleton() {
  const { compact, splitTools, splitHints, large, fontScale } = useCheckpointLayout();
  return <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading checkpoint"
    accessibilityState={{ busy: true }} accessibilityLiveRegion="polite" pointerEvents="none" style={s.content}>
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.choices}>
      <View style={s.tools}>
        <View style={[s.toolRow, splitTools && s.stacked]}>
          <View style={s.navigator}><SkeletonBar w={120} h={space.md * fontScale} /></View>
          <View style={[s.actions, splitTools && s.spread, splitHints && s.stacked]}>
            <View style={s.toggle}><SkeletonBar w={96} h={space.md * fontScale} /></View>
            <View style={s.toggle}><SkeletonBar w={96} h={space.md * fontScale} /></View>
          </View>
        </View>
        <SkeletonBar h={space.xs} color={ink.borderStrong} />
      </View>
      <View style={[s.prompt, compact && s.compactPrompt]}>
        <SkeletonBar w="75%" h={space.xxl * fontScale} />
        <SkeletonBar w="58%" h={space.md * fontScale} />
        <SkeletonBar w="56%" h={HEADER_TARGET} color={ink.border} />
      </View>
      {[0, 1, 2, 3].map(i => <View key={i} style={[s.choice, compact && s.compactChoice]}>
        <SkeletonBar w={space.md} />
        <View style={s.answer}>
          <SkeletonBar w={i % 2 ? "32%" : "43%"} h={space.lg * fontScale} />
          <SkeletonBar w="52%" h={space.md * fontScale} color={ink.border} />
        </View>
      </View>)}
      <View style={[s.nav, large && s.navStack]}>
        <SkeletonBar w={large ? "100%" : "45%"} h={HEADER_TARGET} color={ink.border} />
        <SkeletonBar w={large ? "100%" : "45%"} h={HEADER_TARGET} color={ink.border} />
      </View>
    </View>
  </View>;
}

export const checkpointStyles = StyleSheet.create({
  content: { width: "100%", maxWidth: 600, alignSelf: "center", paddingHorizontal: space.lg,
    paddingTop: space.sm, gap: space.sm, paddingBottom: HEADER_TARGET },
  tools: { gap: space.xs },
  toolRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  stacked: { flexDirection: "column", alignItems: "stretch", gap: 0 },
  fill: { flex: 1, minWidth: 0 },
  navigator: { minHeight: HEADER_TARGET, flexDirection: "row", alignItems: "center", gap: space.sm },
  skill: { fontFamily: FONTS.outfitSemiBold, color: ink.ink, fontSize: 16, flexShrink: 1 },
  count: { fontFamily: FONTS.monoBold, color: ink.jade[700], fontSize: 13 },
  actions: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: HEADER_TARGET },
  toggle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm, minHeight: HEADER_TARGET },
  // RN 0.79 allocates 51pt, but newer iOS switches draw 12pt wider.
  // Reserve that overhang inside the Pressable so the full track responds.
  switchBounds: { paddingEnd: space.md },
  spread: { justifyContent: "space-between" },
  label: { fontFamily: FONTS.outfitMedium, fontSize: 16, color: ink.ink, flexShrink: 1 },
  flag: { alignItems: "center", justifyContent: "center", width: HEADER_TARGET, height: HEADER_TARGET },
  track: { flexDirection: "row", gap: space.xs },
  step: { flex: 1, height: space.xs, borderRadius: RADII.pill, backgroundColor: ink.borderStrong },
  progress: { backgroundColor: ink.jade[600] },
  prompt: { gap: space.sm, paddingVertical: space.xl, alignItems: "center" },
  compactPrompt: { paddingVertical: space.sm },
  question: { fontSize: 28, fontWeight: "600", textAlign: "center", color: ink.ink },
  sentence: { fontSize: 21, lineHeight: 32, fontWeight: "500" },
  reading: { textAlign: "left", alignSelf: "stretch" },
  center: { textAlign: "center" },
  pinyin: { fontFamily: FONTS.mono, fontSize: 15, color: ink.vermilion[800] },
  english: { fontFamily: FONTS.outfit, fontSize: 16, color: ink.muted },
  play: { alignSelf: "center", maxWidth: "100%", minHeight: HEADER_TARGET, flexDirection: "row", alignItems: "center",
    justifyContent: "center", gap: space.sm, marginTop: space.xs, paddingHorizontal: space.xl, paddingVertical: space.sm,
    borderRadius: RADII.md, backgroundColor: ink.jade[600] },
  playPressed: { backgroundColor: ink.jade[700], opacity: 0.94 },
  playText: { fontFamily: FONTS.outfitSemiBold, fontSize: 16, color: ink.cardSolid, textAlign: "center", flexShrink: 1 },
  choices: { gap: space.sm },
  choice: { flexDirection: "row", gap: space.md, alignItems: "center", minHeight: 60,
    paddingHorizontal: space.lg, paddingVertical: space.md, borderWidth: 1.5, borderRadius: RADII.md,
    backgroundColor: ink.card, borderColor: ink.borderStrong },
  compactChoice: { minHeight: HEADER_TARGET, paddingVertical: space.sm },
  chosen: { borderColor: ink.jade[600], backgroundColor: ink.jade[50] },
  letter: { fontFamily: FONTS.monoBold, fontSize: 14, color: ink.muted },
  answer: { flex: 1, minWidth: 0, gap: space.xs },
  option: { fontSize: 18, color: ink.ink },
  readingHint: { fontSize: 14, fontFamily: FONTS.mono, color: ink.muted },
  radio: { width: 20, height: 20, borderWidth: 1.5, borderColor: ink.muted, borderRadius: RADII.pill },
  marked: { borderWidth: 6, borderColor: ink.jade[600] },
  nav: { flexDirection: "row", justifyContent: "space-between", gap: space.md, marginTop: space.sm },
  navStack: { flexDirection: "column" },
  action: { minHeight: HEADER_TARGET, paddingHorizontal: space.md, justifyContent: "center" },
  block: { flex: 0 },
  inactive: { opacity: 0.56 },
  submit: { backgroundColor: ink.jade[600] },
  gridCell: { width: HEADER_TARGET, height: "auto", minHeight: HEADER_TARGET },
  close: { minHeight: HEADER_TARGET, justifyContent: "center", alignItems: "center" },
  pressed: { opacity: 0.65 },
});
const s = checkpointStyles;
