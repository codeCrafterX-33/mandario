import { memo, useMemo } from "react";
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from "react-native";
import { pinyinSegments, type RubySegment } from "../../../../lib/pinyin-segments";
import { lessonToneColors } from "@/features/learn/lessonPresentation";

type Props = {
  text: string;
  showPinyin: boolean;
  style: StyleProp<TextStyle>;
  pinyinStyle: StyleProp<TextStyle>;
  pinyinOnly?: boolean;
  accessibilityLiveRegion?: "polite" | "assertive";
};

// Keep the dictionary out of app startup and off the Pinyin-off path.
function readings(text: string) {
  const { pinyin } = require("pinyin-pro") as typeof import("pinyin-pro");
  return pinyinSegments(pinyin(text, { type: "all" }));
}

// Native text has no <ruby>. Wrap on word boundaries, keeping each reading
// above its Hanzi and each stretch of Latin text intact (not letter-spaced).
function rubyWords(text: string) {
  const words: RubySegment[][] = [];
  let word: RubySegment[] | undefined;
  for (const segment of readings(text)) {
    if (/^\s+$/u.test(segment.char)) {
      word = undefined;
      continue;
    }
    if (!word) {
      word = [];
      words.push(word);
    }
    const last = word[word.length - 1];
    if (last && !last.pinyin && !segment.pinyin) last.char += segment.char;
    else word.push(segment);
  }
  return words;
}

export const CourseRubyText = memo(function CourseRubyText({ text, showPinyin, style, readingSize, prefix, heading }: {
  text: string;
  showPinyin: boolean;
  style: TextStyle;
  readingSize: number;
  prefix?: string;
  heading?: boolean;
}) {
  const words = useMemo(() => showPinyin && /\p{Script=Han}/u.test(text) ? rubyWords(text) : null, [showPinyin, text]);
  const role = heading ? "header" : "text";
  const label = prefix ? <Text style={[style, ruby.prefix]}>{prefix}</Text> : null;
  if (!words) return <Text accessibilityRole={role} style={style}>{label ? <>{label} {text}</> : text}</Text>;
  return (
    <View accessible accessibilityRole={role} accessibilityLabel={prefix ? prefix + " " + text : text}
      style={[ruby.flow, { columnGap: (style.fontSize ?? 14) * 0.26 }]}>
      {label}
      {words.map((word, i) => word.length === 1 && !word[0].pinyin ? (
        <Text key={i} style={style}>{word[0].char}</Text>
      ) : (
        <View key={i} style={ruby.flow}>
          {word.map(({ char, pinyin, tone }, j) => pinyin ? (
            <View key={j} style={ruby.glyph}>
              <Text style={{ fontSize: readingSize, color: lessonToneColors[tone ?? 5], fontWeight: tone === 5 ? "600" : "700" }}>{pinyin}</Text>
              <Text style={style}>{char}</Text>
            </View>
          ) : <Text key={j} style={style}>{char}</Text>)}
        </View>
      ))}
    </View>
  );
});

const ruby = StyleSheet.create({
  flow: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", maxWidth: "100%", rowGap: 2 },
  glyph: { alignItems: "center", paddingHorizontal: 1.5 },
  prefix: { fontWeight: "700" },
});

export function CoursePinyinText({ text, showPinyin, style, pinyinStyle, pinyinOnly, accessibilityLiveRegion }: Props) {
  const segments = useMemo(() => showPinyin && /\p{Script=Han}/u.test(text) ? readings(text) : [], [text, showPinyin]);
  const source = <Text style={style} accessibilityLiveRegion={accessibilityLiveRegion}>{text}</Text>;
  if (!segments.some(s => s.pinyin)) return pinyinOnly ? null : source;

  // Leave blanks intact and never echo unrecognised characters into a listening hint.
  const line = <Text style={pinyinStyle}>
    {segments.map(({ pinyin, char, tone }, index) => {
      if (pinyin) return (
        <Text key={index} style={{ color: lessonToneColors[tone ?? 5] }}>
          {index && segments[index - 1].pinyin ? " " : ""}{pinyin}
        </Text>
      );
      if (/[，。！？、：；,.!?;:]/u.test(char)) return char;
      if (char === "_") return "_";
      if (index && segments[index - 1].pinyin) return " ";
      return null;
    })}
  </Text>;
  if (pinyinOnly) return line;
  return <View style={{ gap: 3 }}>{source}{line}</View>;
}
