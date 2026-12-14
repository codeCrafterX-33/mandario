import React, { useRef, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { Check, ChevronDown, Search } from "lucide-react-native";
import { FONTS, PAPER_THEME as paper, RADII, SPACING } from "@/theme/tokens";

const hskTrackIds = ["hsk-1", "hsk-2", "hsk-3", "hsk-4", "hsk-5", "hsk-6"];
const statuses = { all: "All words", due: "Due", saved: "Saved", new: "New" };
const tracks = [
  { value: "", label: "All decks" },
  ...hskTrackIds.map(id => ({ value: id, label: "HSK " + id.slice(4) + " lessons" })),
  { value: "elementary-1", label: "Elementary I lessons" },
];
const levels = [
  { value: "", label: "All levels" },
  ...hskTrackIds.map(id => ({ value: id.slice(4), label: "HSK " + id.slice(4) })),
];

type Option = { value: string; label: string };
function Select({ label, value, options, disabled, reduced, onChange }: {
  label: string; value: string; options: Option[]; disabled: boolean; reduced: boolean;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const list = useRef<ScrollView>(null);
  const safe = useSafeAreaInsets();
  const close = () => setOpen(false);
  const selected = options.find(option => option.value === value)?.label ?? value;
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={label + ": " + selected}
        accessibilityState={{ expanded: open, disabled }} disabled={disabled} onPress={() => setOpen(true)}
        style={({ pressed }) => [s.select, (open || pressed) && s.pressed]}>
        <Text style={[s.text, s.value]}>{selected}</Text>
        <ChevronDown size={16} color={paper.jade[700]} />
      </Pressable>
      {open && <Modal visible transparent animationType={reduced ? "none" : "fade"} onRequestClose={close}>
        <View style={[s.overlay, { paddingTop: safe.top + SPACING.md }]}>
          <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close} />
          <View accessibilityViewIsModal onAccessibilityEscape={close}
            style={[s.sheet, { paddingBottom: Math.max(safe.bottom || 0, SPACING.md),
              paddingHorizontal: Math.max(safe.left || 0, safe.right || 0, SPACING.lg) }]}>
            <View style={s.sheetHeader}>
              <Text accessibilityRole="header" style={s.title}>{label}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={"Close " + label} onPress={close}
                style={({ pressed }) => [s.option, pressed && s.pressed]}>
                <Text style={s.text}>Close</Text>
              </Pressable>
            </View>
            <ScrollView ref={list} keyboardShouldPersistTaps="handled">
              {options.map(option => {
                const active = option.value === value;
                return <Pressable key={option.value} accessibilityLabel={option.label} accessibilityRole="button" accessibilityState={{ selected: active }}
                  onLayout={active ? ({ nativeEvent: { layout } }) =>
                    list.current?.scrollTo({ y: Math.max(0, layout.y - layout.height), animated: false }) : undefined}
                  onPress={() => { close(); if (!active && !disabled) onChange(option.value); }}
                  style={({ pressed }) => [s.option, (active || pressed) && s.pressed]}>
                  <Text style={[s.text, s.value]}>{option.label}</Text>
                  {active && <Check color={paper.jade[700]} size={18} />}
                </Pressable>;
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>}
    </View>
  );
}

type Props = {
  query: string; scope: string; decks?: { number: number; title: string }[];
  quiz: boolean; showPinyin: boolean; filter: keyof typeof statuses; signedIn: boolean;
  blocked: boolean; reduced: boolean; savedDue: boolean;
  onSearch: (value: string) => void; onScope: (value: string) => void;
  onMode: (quiz: boolean) => void; onPinyin: () => void; onFilter: (value: keyof typeof statuses) => void;
};

// The web GlowingExamCard paper treatment, tinted with the deck's jade instead
// of the exam accent. Keep the gradient on its own non-interactive layer.
const FilterPaper = React.memo(function FilterPaper() {
  const id = React.useId().replace(/[^a-z0-9]/gi, "");
  return (
    <View testID="vocabulary-filter-paper" pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, s.paper]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id + "rim"} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0" stopColor={paper.jade[500]} stopOpacity={0.56} />
            <Stop offset="0.45" stopColor={paper.jade[100]} />
            <Stop offset="1" stopColor={paper.jade[200]} />
          </LinearGradient>
          <RadialGradient id={id + "wash"} cx="86%" cy="16%" rx="56%" ry="84%">
            <Stop offset="0" stopColor={paper.jade[100]} />
            <Stop offset="1" stopColor={paper.jade[100]} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" rx={RADII.lg} fill={"url(#" + id + "wash)"}
          stroke={"url(#" + id + "rim)"} strokeWidth={4} />
      </Svg>
    </View>
  );
});

export function VocabularyFilters(props: Props) {
  const { width, fontScale } = useWindowDimensions();
  const [base, lesson = ""] = props.scope.split("&lesson=");
  const track = base.startsWith("track=") ? base.slice(6) : "";
  const elementary = track === "elementary-1";
  const level = elementary ? track : track ? track.slice(4) : base.slice(6);
  const common = { reduced: props.reduced, disabled: props.blocked };
  return (
    <View testID="vocabulary-filters" style={s.panel}>
      <FilterPaper />
      <View style={s.search}>
        <Search size={17} color={paper.muted} />
        <TextInput style={s.input} accessibilityLabel="Search vocabulary"
          placeholder="Search hanzi, pinyin, or English" placeholderTextColor={paper.muted}
          autoCapitalize="none" editable={!props.blocked} value={props.query} onChangeText={props.onSearch} />
      </View>
      <View style={[s.row, s.modes]}>
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: props.showPinyin }}
          onPress={props.onPinyin} style={({ pressed }) => [s.chip, pressed && s.pressed]}>
          <Text style={s.text}>{props.showPinyin ? "Pinyin: On" : "Pinyin: Off"}</Text>
        </Pressable>
        <View style={s.segment}>
          {["Flashcards", "Quick Quiz"].map((label, i) => {
            const selected = props.quiz === (i === 1);
            return <Pressable key={label} accessibilityRole="button" disabled={props.blocked}
              accessibilityState={{ selected, disabled: props.blocked }} onPress={() => props.onMode(i === 1)}
              style={({ pressed }) => [s.mode, selected && s.selectedMode, pressed && s.pressed]}>
              <Text style={[s.text, !selected && s.muted]}>{label}</Text>
            </Pressable>;
          })}
        </View>
      </View>
      <View style={s.row}>
        {(Object.keys(statuses) as Array<keyof typeof statuses>).map(id => {
          if (id === "saved" && !props.signedIn) return null;
          const selected = props.filter === id;
          return <Pressable key={id} accessibilityRole="button" disabled={props.blocked}
            accessibilityState={{ selected, disabled: props.blocked }} onPress={() => props.onFilter(id)}
            style={({ pressed }) => [s.chip, selected && s.selected, pressed && s.pressed]}>
            <Text style={[s.text, selected && s.green]}>{id === "due" && props.savedDue ? "Saved due" : statuses[id]}</Text>
          </Pressable>;
        })}
      </View>
      <View style={[s.fields, width / (fontScale || 1) < 320 && s.stacked]}>
        <Select {...common} label="Level" value={level}
          options={elementary ? [...levels, { value: track, label: "Elementary I" }] : levels}
          onChange={value => props.onScope(value ? "level=" + value : "")} />
        <Select {...common} label="Lesson deck" value={track} options={tracks}
          onChange={value => props.onScope(value ? "track=" + value : "")} />
      </View>
      {!!track && !!props.decks?.length && <Select {...common} label="Lesson" value={lesson}
        options={[{ value: "", label: "All lessons" }, ...props.decks.map(deck =>
          ({ value: String(deck.number), label: deck.number + ". " + deck.title }))]}
        onChange={value => props.onScope(base + (value ? "&lesson=" + value : ""))} />}
    </View>
  );
}

const s = StyleSheet.create({
  panel: { backgroundColor: paper.cardSolid, borderRadius: RADII.lg, padding: SPACING.sm, gap: SPACING.sm,
    shadowColor: paper.jade[600], shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.09, shadowRadius: SPACING.lg, elevation: 2 },
  paper: { overflow: "hidden", borderRadius: RADII.lg },
  search: { flexDirection: "row", alignItems: "center", paddingHorizontal: SPACING.md, gap: SPACING.sm, backgroundColor: paper.bg, borderRadius: RADII.pill, borderColor: paper.border, borderWidth: 1 },
  input: { flex: 1, minHeight: 44, fontFamily: FONTS.outfit, fontSize: 14, color: paper.ink },
  row: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.xs, alignItems: "center" },
  modes: { justifyContent: "space-between" },
  segment: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", padding: SPACING.xs, backgroundColor: paper.bg, borderRadius: RADII.lg, maxWidth: "100%" },
  mode: { justifyContent: "center", minHeight: 44, paddingHorizontal: SPACING.sm, borderRadius: RADII.pill },
  selectedMode: { backgroundColor: paper.cardSolid },
  chip: { minHeight: 44, minWidth: 44, alignItems: "center", justifyContent: "center", borderRadius: RADII.pill, paddingHorizontal: SPACING.sm, borderWidth: 1, borderColor: paper.borderStrong },
  selected: { backgroundColor: paper.jade[100], borderColor: paper.jade[700] },
  text: { fontFamily: FONTS.outfitSemiBold, fontSize: 14, color: paper.ink },
  muted: { color: paper.muted },
  green: { color: paper.jade[700] },
  fields: { flexDirection: "row", gap: SPACING.sm, borderTopWidth: 1, borderColor: paper.border, paddingTop: SPACING.sm },
  stacked: { flexDirection: "column" },
  field: { flexGrow: 1, flexShrink: 1, flexBasis: "auto", minWidth: 0, gap: SPACING.xs },
  label: { fontFamily: FONTS.outfitSemiBold, color: paper.muted, fontSize: 13 },
  select: { minHeight: 44, paddingHorizontal: SPACING.sm, paddingVertical: SPACING.xs, flexDirection: "row", gap: SPACING.xs, alignItems: "center", borderWidth: 1, borderColor: paper.borderStrong, borderRadius: RADII.sm },
  value: { flex: 1 },
  pressed: { backgroundColor: paper.jade[50] },
  overlay: { flex: 1, justifyContent: "flex-end", alignItems: "center", backgroundColor: "rgba(16,13,9,0.45)" },
  sheet: { width: "100%", maxWidth: 600, maxHeight: "92%", backgroundColor: paper.bg, paddingTop: SPACING.sm, borderTopLeftRadius: RADII.lg, borderTopRightRadius: RADII.lg },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: SPACING.sm },
  title: { flexShrink: 1, fontFamily: FONTS.serif, fontSize: 22, color: paper.ink },
  option: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: SPACING.sm, paddingHorizontal: SPACING.sm, paddingVertical: SPACING.sm, borderRadius: RADII.sm },
});
