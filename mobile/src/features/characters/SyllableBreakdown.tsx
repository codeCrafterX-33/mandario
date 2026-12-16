import React, {useCallback, useState} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {useFocusEffect} from "@react-navigation/native";
import {StyleSheet, Text, View, useWindowDimensions} from "react-native";
import {lessonReadingKey, readLessonReading} from "@/features/learn/lessonPresentation";
import {FONTS, PAPER_THEME as paper, SPACING} from "@/theme/tokens";
import {syllableReadings, syllableToneLabel} from "../../../../lib/pinyin-syllable";

export function useCharacterPinyin() {
  const [visible, setVisible] = useState(false);
  useFocusEffect(useCallback(() => {
    let mounted = true;
    void AsyncStorage.getItem(lessonReadingKey).then(raw => {
      if (mounted) setVisible(readLessonReading(raw, true).pinyin);
    }, () => {
      if (mounted) setVisible(false);
    });
    return () => { mounted = false; };
  }, []));
  return visible;
}

export function SyllableBreakdown({pinyin}: {pinyin: string}) {
  const {width, fontScale} = useWindowDimensions();
  const compact = width / (fontScale || 1) < 264;
  const visible = useCharacterPinyin();
  const readings = visible ? syllableReadings(pinyin) : [];
  if (!readings.length) return null;

  return <View style={s.surface}>
    <Text accessibilityRole="header" style={s.heading}>Syllable breakdown</Text>
    {readings.map(({syllable, initial, final, tone, note}, i) => <View key={syllable} style={[s.reading, i > 0 && s.alternate]}>
      {readings.length > 1 && <Text style={s.pinyin}>{syllable}</Text>}
      <View style={compact ? s.rows : s.row}>
        {[["Initial",initial || "None"],["Final",final],["Tone",syllableToneLabel[tone]]].map(([label, value]) =>
          <View key={label} style={compact ? s.partRow : s.part}>
            <Text style={[s.label, compact && s.left]}>{label}</Text>
            <Text style={[s.value, compact && s.right]}>{value}</Text>
          </View>)}
      </View>
      {note && <Text style={s.note}>{note}</Text>}
    </View>)}
  </View>;
}

const s = StyleSheet.create({
  surface: {borderTopColor: paper.borderStrong, borderTopWidth: 1, paddingTop: SPACING.sm, gap: SPACING.sm},
  heading: {color: paper.ink, fontFamily: FONTS.outfitSemiBold, fontSize: 14},
  reading: {gap: SPACING.xs},
  alternate: {borderTopWidth: 1, borderTopColor: paper.border, paddingTop: SPACING.sm},
  pinyin: {color: paper.jade[700], fontFamily: FONTS.outfitSemiBold, fontSize: 16},
  row: {flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm},
  part: {flex: 1, minWidth: 0, gap: SPACING.xs},
  rows: {gap: SPACING.xs},
  partRow: {flexDirection: "row", alignItems: "baseline", gap: SPACING.xs},
  left: {flex: 0.8},
  right: {flex: 1},
  label: {color: paper.muted, fontFamily: FONTS.outfit, fontSize: 13},
  value: {color: paper.ink, fontFamily: FONTS.outfitSemiBold, fontSize: 16},
  note: {color: paper.muted, fontFamily: FONTS.outfit, fontSize: 13},
});
