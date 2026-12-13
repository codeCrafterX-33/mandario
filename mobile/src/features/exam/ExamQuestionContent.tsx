import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { assetUrl } from "@/api/client";
import type { MobileAttemptResponse } from "@/api/types";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

type Question = MobileAttemptResponse["questions"][number];
type Props = {
  question: Question;
  showPinyin: boolean;
  mediaAuth?: Record<string, string>;
};

function MaterialImage({ url, label, mediaAuth }: Pick<Props, "mediaAuth"> & { url: string; label: string }) {
  const headers = url.startsWith("/api/exam-media/") ? mediaAuth : undefined;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label}>
      <Image key={url} source={{ uri: assetUrl(url), headers }} style={styles.image} contentFit="contain" />
    </View>
  );
}

function WorkedExample({ urls, mediaAuth }: Pick<Props, "mediaAuth"> & { urls: string[] }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <View style={styles.example}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)}>
        <Text style={styles.link}>{expanded ? "Hide worked example" : "View worked example"}</Text>
      </Pressable>
      {expanded && <>
        <Text style={styles.note}>This is a sample answer, not a question to answer.</Text>
        {urls.map((url, index) => (
          <MaterialImage key={url} url={url} label={`Worked example ${index + 1}`} mediaAuth={mediaAuth} />
        ))}
      </>}
    </View>
  );
}

function Reading({ segments, showPinyin, option }: {
  segments: Array<{ text: string; pinyin?: string }>;
  showPinyin: boolean;
  option?: boolean;
}) {
  const pinyin = showPinyin && segments.some(segment => segment.pinyin)
    ? segments.map(segment => segment.pinyin ?? segment.text).join(" ")
    : null;
  return <>
    <Text style={option ? styles.option : styles.question}>{segments.map(segment => segment.text).join("")}</Text>
    {!!pinyin && <Text style={styles.pinyin}>{pinyin}</Text>}
  </>;
}

export function ExamQuestionContent({ question, showPinyin, mediaAuth }: Props) {
  const p = question.presentation;
  const images = new Set(p?.imageUrls);
  if (p?.imageUrl) images.add(p.imageUrl);
  const promptReading = showPinyin && (question.section !== "LISTENING" || /[\u4e00-\u9fff]/.test(question.question));
  return <>
    {!!p?.part && <Text style={styles.note}>{p.part}</Text>}
    <Text style={p?.body ? styles.instruction : styles.question}>{question.question}</Text>
    {promptReading && !!question.pinyin && <Text style={styles.pinyin}>{question.pinyin}</Text>}
    {!!p?.exampleImages?.length && (
      <WorkedExample key={question.id} urls={p.exampleImages} mediaAuth={mediaAuth} />
    )}
    {[...images].map((url, index) => (
      <MaterialImage key={url} url={url} label={`Question material ${index + 1} of ${images.size}`} mediaAuth={mediaAuth} />
    ))}
    {!!p?.body?.length && <Reading segments={p.body} showPinyin={showPinyin} />}
    {!!p?.statement?.length && (
      <View style={styles.statement}>
        <Text style={styles.note}>{/true(?: or |\/)false/i.test(p.part ?? "") ? "Statement · True or false?" : "Question"}</Text>
        <Reading segments={p.statement} showPinyin={showPinyin} />
      </View>
    )}
    {p?.responseMode === "TEXT_EXACT" && <Text style={styles.note}>Enter the order of A, B, C.</Text>}
    {p?.responseMode === "TEXT_REVIEW" && <Text style={styles.note}>Write in Chinese. Compare your answer with the guide after submission.</Text>}
  </>;
}

export function ExamOptionContent({ question, index, showPinyin, mediaAuth }: Props & { index: number }) {
  const p = question.presentation;
  const image = p?.optionImages?.[index];
  const segments = p?.optionRuby?.[index];
  const option = question.options[index];
  return (
    <View style={styles.optionBody}>
      {image ? (
        <MaterialImage url={image} label={option} mediaAuth={mediaAuth} />
      ) : (
        <Reading segments={segments ?? [{ text: option, pinyin: p?.optionPinyin?.[index] }]} showPinyin={showPinyin} option />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  note: { fontFamily: FONTS.outfitSemiBold, fontSize: 14, color: PAPER_THEME.muted },
  instruction: { fontFamily: FONTS.outfit, fontSize: 16, lineHeight: 23, color: PAPER_THEME.ink },
  question: { fontFamily: FONTS.outfitSemiBold, fontSize: 18, lineHeight: 26, color: PAPER_THEME.ink },
  pinyin: { fontFamily: FONTS.mono, fontSize: 13, color: PAPER_THEME.vermilion[600] },
  statement: { borderLeftWidth: 2, borderLeftColor: PAPER_THEME.borderStrong, paddingLeft: SPACING.md, gap: SPACING.sm },
  example: { backgroundColor: PAPER_THEME.bg, borderRadius: RADII.md, paddingHorizontal: SPACING.md },
  link: { fontFamily: FONTS.outfitSemiBold, fontSize: 15, color: PAPER_THEME.vermilion[600], paddingVertical: 14 },
  image: { width: "100%", height: 180, borderRadius: RADII.md },
  optionBody: { flex: 1, gap: 4 },
  option: { fontFamily: FONTS.outfit, fontSize: 16, color: PAPER_THEME.ink },
});
