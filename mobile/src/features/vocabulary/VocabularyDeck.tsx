import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { ArrowLeft, ArrowRight } from "lucide-react-native";
import { vocabularyMasteryLabel } from "../../../../lib/vocabulary-carousel";
import type { MobileVocabularyItem } from "@/api/types";
import { FONTS, PAPER_THEME as paper, RADII, SPACING } from "@/theme/tokens";

export const DECK_PAGE_SIZE = 12;
const marks = [1, 2, 3, 4, 5];

type Props = {
  items: MobileVocabularyItem[];
  activeIndex: number;
  page: number;
  showPinyin: boolean;
  onPage: (page: number) => void;
  onSelect: (index: number) => void;
};

export function VocabularyDeck({ items, activeIndex, page, showPinyin, onPage, onSelect }: Props) {
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / (fontScale || 1) < 360;
  const practiced = useMemo(() => items.filter(item => item.progress != null).length, [items]);
  const pages = Math.ceil(items.length / DECK_PAGE_SIZE);
  const current = Math.min(page, pages - 1);
  const start = current * DECK_PAGE_SIZE;
  const rows = items.slice(start, start + DECK_PAGE_SIZE);

  function pageButton(direction: -1 | 1) {
    const disabled = current + direction < 0 || current + direction >= pages;
    const label = direction === -1 ? "Previous" : "Next";
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={label + " deck page"}
        accessibilityState={{ disabled }} disabled={disabled} onPress={() => onPage(current + direction)}
        style={({ pressed }) => [s.pageButton, disabled && s.disabled, pressed && s.pressed]}>
        {direction === -1 && <ArrowLeft size={15} color={paper.ink} />}
        <Text style={s.control}>{label}</Text>
        {direction === 1 && <ArrowRight size={15} color={paper.ink} />}
      </Pressable>
    );
  }

  return (
    <View style={s.deck}>
      <Text style={s.eyebrow}>YOUR WORD COLLECTION</Text>
      <View style={s.heading}>
        <Text accessibilityRole="header" style={s.title}>Vocabulary deck</Text>
        <Text style={s.count}>{items.length}</Text>
      </View>
      <Text style={s.info}>{practiced} practiced · Select a word to study</Text>
      {rows.map((item, offset) => {
        const index = start + offset;
        const selected = index === activeIndex;
        const level = item.progress?.masteryLevel;
        const mastery = vocabularyMasteryLabel(level);
        const compact = stacked || item.hanzi.length > 4;
        return (
          <Pressable key={item.id} testID={"vocabulary-word-" + (index + 1)} accessibilityRole="button" accessibilityState={{ selected }}
            accessibilityLabel={["Study word " + (index + 1), item.hanzi, showPinyin && item.pinyin,
              item.english, "HSK " + item.hskLevel, mastery, (level ?? 0) + " of 5"].filter(Boolean).join(", ")}
            onPress={() => onSelect(index)}
            style={({ pressed }) => [s.word, selected && s.current, pressed && s.pressed]}>
            <Text style={s.number}>{String(index + 1).padStart(2, "0")}</Text>
            <View style={[s.wordBody, compact && s.stacked]}>
              <Text style={[s.hanzi, !compact && s.short]}>{item.hanzi}</Text>
              <View style={[s.details, !compact && s.fill]}>
                {showPinyin && <Text style={s.pinyin}>{item.pinyin}</Text>}
                <Text style={s.translation}>{item.english}</Text>
              </View>
              <View style={s.meta}>
                <Text style={s.number}>HSK {item.hskLevel}</Text>
                <View style={s.details}>
                  <Text style={s.mastery}>{mastery}</Text>
                  <View style={s.ticks}>
                    {marks.map(mark => <View key={mark} style={[s.tick, mark <= (level ?? 0) && s.filled]} />)}
                  </View>
                </View>
              </View>
            </View>
          </Pressable>
        );
      })}
      <Text accessibilityLiveRegion="polite" style={s.range}>Showing {start + 1}–{start + rows.length} of {items.length} words</Text>
      <View style={s.pagination}>
        {pageButton(-1)}
        <Text style={s.translation}>Page {current + 1} of {pages}</Text>
        {pageButton(1)}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  deck: { borderTopWidth: 1, borderColor: paper.borderStrong, marginTop: SPACING.md, paddingTop: SPACING.xxl },
  eyebrow: { fontFamily: FONTS.outfitBold, fontSize: 11, letterSpacing: 1.6, color: paper.muted },
  heading: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: SPACING.sm, marginVertical: SPACING.sm },
  title: { fontFamily: FONTS.serif, fontSize: 32, color: paper.ink },
  count: { fontFamily: FONTS.mono, fontSize: 12, color: paper.ink, paddingHorizontal: SPACING.sm, paddingVertical: SPACING.xs, borderWidth: 1, borderColor: paper.borderStrong, borderRadius: RADII.pill },
  info: { fontFamily: FONTS.outfit, fontSize: 13, color: paper.muted, marginBottom: SPACING.lg },
  word: { flexDirection: "row", alignItems: "center", minHeight: 92, gap: SPACING.sm, paddingHorizontal: SPACING.sm, paddingVertical: SPACING.lg, borderRadius: RADII.sm, borderBottomWidth: 1, borderBottomColor: "#e3ddd3" },
  current: { backgroundColor: "#e9e3d7", borderLeftWidth: 3, borderLeftColor: "#9a573c", paddingLeft: SPACING.sm - 3 },
  pressed: { backgroundColor: "#eee9e0" },
  number: { fontFamily: FONTS.mono, color: paper.muted, fontSize: 11 },
  wordBody: { flex: 1, flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  stacked: { flexDirection: "column", alignItems: "stretch" },
  hanzi: { fontSize: 24, fontWeight: "700", color: paper.ink },
  short: { width: 52 },
  details: { gap: SPACING.xs },
  fill: { flex: 1 },
  pinyin: { fontFamily: FONTS.outfitSemiBold, fontSize: 14, color: paper.ink },
  translation: { fontFamily: FONTS.outfit, fontSize: 13, color: paper.muted },
  meta: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: SPACING.sm },
  mastery: { fontFamily: FONTS.outfitBold, fontSize: 12, color: paper.jade[700] },
  ticks: { flexDirection: "row", gap: 3 },
  tick: { width: 4, height: 13, borderRadius: 3, backgroundColor: "#d9d2c6" },
  filled: { backgroundColor: "#66816b" },
  range: { marginTop: SPACING.xl, marginBottom: SPACING.sm, fontFamily: FONTS.outfit, fontSize: 13, color: paper.muted },
  pagination: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: SPACING.sm },
  pageButton: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: SPACING.xs, paddingHorizontal: SPACING.sm, borderRadius: RADII.sm, borderWidth: 1, borderColor: paper.borderStrong },
  control: { fontFamily: FONTS.outfitSemiBold, fontSize: 14, color: paper.ink },
  disabled: { opacity: 0.45 },
});
