import React, { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { Square, Volume2 } from "lucide-react-native";
import { apiFetch } from "@/api/client";
import { useMandarioAudio } from "@/audio/useMandarioAudio";
import { FONTS, HEADER_TARGET, PAPER_THEME as paper, RADII, SPACING } from "@/theme/tokens";
import { StrokeCanvas } from "@/features/characters/StrokeCanvas";
import {
  checkComparisonGuide, getScriptComparison, type ComparisonProps, type ScriptComparison, type ScriptForm,
} from "../../../../lib/character-script-comparison";

export function CharacterScriptComparison({ character, word, onOpen }: ComparisonProps & { onOpen?: () => void }) {
  const [open, setOpen] = useState(false);
  const comparison = getScriptComparison(character, word);
  if (!comparison) return null;
  const close = () => setOpen(false);
  return <>
    <Pressable accessibilityRole="button" style={({ pressed }) => [s.action, pressed && s.pressed]} onPress={() => { onOpen?.(); setOpen(true); }}>
      <Text style={s.link}>{comparison.label}</Text>
    </Pressable>
    {open && <Modal visible presentationStyle="pageSheet" onRequestClose={close}>
      <ComparisonSheet comparison={comparison} close={close} />
    </Modal>}
  </>;
}

function ComparisonSheet({ comparison, close }: { comparison: ScriptComparison; close: () => void }) {
  const [selected, setSelected] = useState(0);
  const [unavailable, setUnavailable] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useMandarioAudio();
  const { width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const active = comparison.forms[selected];

  function pronounce(url: string) {
    setUnavailable(false);
    if (audio.isPlaying && playing === url) {
      audio.stop();
      setPlaying(null);
      return;
    }
    setPlaying(url);
    // No speech fallback: pronouncing the isolated glyph could change its meaning.
    void audio.play({ url, text: "", onFinished: () => setPlaying(null),
      onError: () => { setUnavailable(true); setPlaying(null); } });
  }

  return <View accessibilityViewIsModal onAccessibilityEscape={close} style={[s.sheet, {
    paddingTop: insets.top, paddingBottom: insets.bottom,
    paddingHorizontal: Math.max(insets.left || 0, insets.right || 0, SPACING.lg),
  }]}>
    <View style={s.header}>
      <Text accessibilityRole="header" style={s.heading}>{comparison.label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Close comparison" style={({ pressed }) => [s.action, pressed && s.pressed]} onPress={close}>
        <Text style={s.link}>Close</Text>
      </Pressable>
    </View>
    <ScrollView contentContainerStyle={s.body}>
      {active && <View style={[s.forms, width / fontScale < 300 && s.stack]}>
        {comparison.forms.map(({ hanzi, strokeCount, label }, i) =>
          <Pressable key={hanzi} accessibilityRole="button" accessibilityState={{selected: i === selected}}
            accessibilityLabel={label + " " + hanzi + ", " + strokeCount + " strokes"}
            style={({ pressed }) => [s.form, i === selected && s.selected, pressed && s.pressed]} onPress={() => setSelected(i)}>
            <Text style={s.label}>{label}</Text>
            <Text style={s.hanzi}>{hanzi}</Text>
            <Text style={s.gloss}>{strokeCount} strokes</Text>
          </Pressable>)}
      </View>}
      {comparison.note && <Text style={s.gloss}>{comparison.note}</Text>}
      {comparison.examples.map(({simplified, traditional, pinyin, meaning, audio: url}) =>
        <View style={s.row} key={simplified}>
          <View style={s.word}>
            <Text style={s.spelling}>{simplified}{traditional !== simplified ? " / " + traditional : ""}</Text>
            <Text style={s.pinyin}>{pinyin}</Text>
            <Text style={s.gloss}>{meaning}</Text>
          </View>
          {url && <Pressable accessibilityRole="button" style={({ pressed }) => [s.action, s.audio, pressed && s.pressed]} onPress={() => pronounce(url)}
            accessibilityLabel={(audio.isPlaying && playing === url ? "Stop " : "Hear ") + simplified + " in Mandarin"}>
            {audio.isPlaying && playing === url ? <Square size={15} fill={paper.jade[700]} color={paper.jade[700]} />
              : <Volume2 size={18} color={paper.jade[700]} />}
          </Pressable>}
        </View>)}
      {unavailable && <Text accessibilityLiveRegion="polite" style={s.gloss}>The recording couldn’t play. Try again.</Text>}
      {active && <ComparisonGuide key={active.hanzi} form={active} />}
    </ScrollView>
  </View>;
}

const noop = () => {};
function ComparisonGuide({ form }: { form: ScriptForm }) {
  const guide = useQuery({
    queryKey: ["comparison-strokes", form.strokeDataUrl, form.strokeCount],
    retry: false,
    queryFn: async ({ signal }) => checkComparisonGuide(await apiFetch(form.strokeDataUrl, { signal }), form.strokeCount),
  });
  if (guide.isError) return <>
    <Text accessibilityLiveRegion="polite" style={s.gloss}>The stroke guide for {form.hanzi} couldn’t load.</Text>
    <Pressable accessibilityRole="button" style={({ pressed }) => [s.action, pressed && s.pressed]} onPress={() => void guide.refetch()}>
      <Text style={s.link}>Retry stroke guide</Text>
    </Pressable>
  </>;
  return <View style={s.player}>
    {guide.data ? <StrokeCanvas mode="watch" data={guide.data} reference={form.hanzi}
      onComplete={noop} onDrawing={noop} onPaper={noop} />
      : <View accessibilityRole="progressbar" accessibilityState={{busy:true}}
        accessibilityLabel={"Loading strokes for " + form.hanzi} style={s.placeholder} />}
  </View>;
}

const s = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: paper.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: SPACING.md, paddingVertical: SPACING.sm },
  heading: { flexShrink: 1, fontFamily: FONTS.serif, color: paper.ink, fontSize: 30 },
  action: { minHeight: HEADER_TARGET, minWidth: HEADER_TARGET, alignSelf: "flex-start", alignItems: "center", justifyContent: "center" },
  audio: { alignSelf: "center", borderWidth: 1, borderColor: paper.borderStrong, borderRadius: RADII.sm },
  pressed: { opacity: 0.72 },
  link: { fontSize: 15, color: paper.jade[700], fontFamily: FONTS.outfitSemiBold, textDecorationLine: "underline" },
  body: { alignSelf: "center", width: "100%", maxWidth: 480, gap: SPACING.md, paddingBottom: SPACING.xxl },
  forms: { flexDirection: "row", gap: SPACING.sm },
  stack: { flexDirection: "column" },
  form: { flexGrow: 1, flexBasis: "auto", alignItems: "center", justifyContent: "center", padding: SPACING.sm,
    borderColor: paper.borderStrong, borderWidth: 2, borderRadius: RADII.sm },
  selected: { borderColor: paper.jade[700], backgroundColor: paper.cardSolid },
  label: { fontFamily: FONTS.outfitSemiBold, fontSize: 15, color: paper.ink },
  hanzi: { fontSize: 40, color: paper.ink },
  row: { flexDirection: "row", alignItems: "center", gap: SPACING.sm, borderBottomWidth: 1,
    borderBottomColor: paper.border, paddingBottom: SPACING.sm },
  word: { flex: 1, gap: SPACING.xs },
  spelling: { fontSize: 20, color: paper.ink },
  pinyin: { fontFamily: FONTS.outfitMedium, color: paper.jade[700], fontSize: 16 },
  gloss: { fontFamily: FONTS.outfit, color: paper.muted, fontSize: 15 },
  player: { width: "100%", maxWidth: 280, alignSelf: "center", gap: SPACING.md },
  placeholder: { width: "96%", aspectRatio: 1, alignSelf: "center", borderRadius: RADII.sm, backgroundColor: paper.border },
});
