import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { Volume2 } from "lucide-react-native";
import { assetUrl } from "@/api/client";
import type { MobileLesson } from "@/api/types";
import { useMandarioAudio } from "@/audio/useMandarioAudio";
import { RevisionBookShell } from "@/features/learn/RevisionBookShell";
import { FONTS, PAPER_THEME } from "@/theme/tokens";

type Example = { zh: string; pinyin: string; en: string };
type Word = Pick<MobileLesson["words"][number], "hanzi" | "pinyin" | "meaning" | "example">;
export type Illustration = { src: string; alt: string; captions: Example[] };

export type RevisionSheet = {
  lesson: MobileLesson;
  illustration?: Illustration | null;
  grammarIllustrations?: Array<{ detail?: Illustration; example?: Illustration }>;
  supplement?: Word[];
  glossary?: Record<string, string> | null;
};

type Page = { id: string; title: string } & (
  | { kind: "intro" | "goals" | "pronunciation" | "pattern" | "recap" }
  | { kind: "words"; words: Word[] }
  | { kind: "grammar"; index: number }
  | { kind: "phrases"; phrases: NonNullable<MobileLesson["phrases"]> }
);

function bookPages(lesson: MobileLesson, supplement: Word[] = []) {
  // Preserve original IDs and groups of five so older bookmarks still resolve.
  const pages: Page[] = lesson.goals.length
    ? [{ id: "goals", title: "What to remember", kind: "goals" }]
    : [{ id: "intro", title: lesson.title, kind: "intro" }];
  const vocabulary = [...lesson.words, ...supplement];
  for (let offset = 0; offset < vocabulary.length; offset += 5) {
    const words = vocabulary.slice(offset, offset + 5);
    pages.push({ id: `words-${words[0].hanzi}`, title: "Key vocabulary", kind: "words", words });
  }
  lesson.grammar?.forEach((point, index) =>
    pages.push({ id: `grammar-${point.id}`, title: "Grammar at a glance", kind: "grammar", index }));
  if (lesson.phonetics) pages.push({ id: "pronunciation", title: "Pronunciation reminder", kind: "pronunciation" });
  if (lesson.pattern) pages.push({ id: "pattern", title: "Sentence pattern", kind: "pattern" });
  const phrases = lesson.phrases ?? [];
  for (let offset = 0; offset < phrases.length; offset += 4) {
    pages.push({ id: `phrases-${offset}`, title: "Useful phrases", kind: "phrases", phrases: phrases.slice(offset, offset + 4) });
  }
  pages.push({ id: "recap", title: "Your lesson recap", kind: "recap" });
  return pages;
}

export function RevisionReader({ lesson, illustration, owner, supplement, glossary, grammarIllustrations }: RevisionSheet & {
  owner?: string | null;
}) {
  const pages = useMemo(() => bookPages(lesson, supplement), [lesson, supplement]);
  const { play } = useMandarioAudio("words");
  const { phonetics, pattern } = lesson;
  const standaloneIllustration = !pattern && !grammarIllustrations?.some(art => art.detail?.src === illustration?.src)
    ? illustration : null;

  function annotate(text: string) {
    if (!glossary) return text;
    // Whole Han runs only: never split a longer example or duplicate its pinyin.
    return text.split(/(\p{Script=Han}+)/u).map((part, index, parts) => {
      const pinyin = index % 2 ? glossary[part] : undefined;
      return !pinyin || parts[index + 1].trimStart().startsWith(`(${pinyin}`) ? part :
        <Text key={index}>{part}<Text style={styles.label}> ({pinyin})</Text></Text>;
    });
  }

  function example({ zh, pinyin, en }: Example, key?: number) {
    return <Pressable key={key} accessibilityRole="button" accessibilityLabel={`Hear ${zh}`}
      onPress={() => play({ text: zh })} style={styles.example}>
      <Text style={styles.chinese}>{zh}</Text>
      <Text style={styles.label}>{pinyin}</Text>
      <Text style={styles.body}>{en}</Text>
    </Pressable>;
  }

  function figure(art?: Illustration | null) {
    if (!art) return null;
    const path = /^(https?:\/\/|\/)/i.test(art.src) ? art.src :
      `/images/mandario/${art.src.includes("/") ? art.src : `revision/${art.src}`}`;
    return <>
      <Image accessibilityLabel={art.alt} source={{ uri: assetUrl(path) }} contentFit="contain" style={styles.illustration} />
      {art.captions.map(example)}
    </>;
  }

  function content(entry: Page) {
    switch (entry.kind) {
      case "intro":
        return <>
          <Text style={styles.chinese}>{lesson.chinese}</Text>
          <Text style={styles.label}>{lesson.pinyin}</Text>
          <Text style={styles.body}>{lesson.subtitle}</Text>
          {figure(standaloneIllustration)}
        </>;
      case "recap":
      case "goals":
        return <>
          {entry.kind === "recap" && <Text style={styles.body}>Close the book for a moment. Can you explain these ideas and use them in a sentence of your own?</Text>}
          {lesson.goals.map((goal, index) => <Text key={index} style={[styles.body, styles.example]}>{annotate(goal)}</Text>)}
          {entry.kind === "recap" && lesson.goals.length > 0 && figure(standaloneIllustration)}
        </>;
      case "words":
        return entry.words.map((word, index) => (
          <View key={index}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Hear ${word.hanzi}`} onPress={() => play({ text: word.hanzi })} style={styles.word}>
              <Text style={[styles.chinese, { flexShrink: 1 }]}>{word.hanzi}</Text>
              <View style={{ flex: 1 }}><Text style={styles.label}>{word.pinyin}</Text><Text style={styles.body}>{word.meaning}</Text></View>
              <Volume2 color={PAPER_THEME.jade[600]} size={16} />
            </Pressable>
            {word.example && example(word.example)}
          </View>
        ));
      case "grammar": {
        const point = lesson.grammar![entry.index];
        const visuals = grammarIllustrations?.[entry.index];
        return <>
          <Text style={styles.subheading}>{annotate(point.title)}</Text>
          {!!point.formula && <Text style={styles.chinese}>{annotate(point.formula)}</Text>}
          <Text style={styles.body}>{annotate(point.summary)}</Text>
          {!!point.watchOut && <Text style={styles.warning}>Remember: {annotate(point.watchOut)}</Text>}
          {figure(visuals?.detail)}
          {point.examples.map((value, index) => index === 0 && visuals?.example ?
            <React.Fragment key={index}>{figure(visuals.example)}</React.Fragment> : example(value, index))}
        </>;
      }
      case "pronunciation":
        return phonetics && <>
          <Text style={styles.subheading}>{phonetics.tipTitle}</Text>
          <Text style={styles.body}>{phonetics.tipBody}</Text>
        </>;
      case "pattern":
        return pattern && <>
          <Text style={styles.chinese}>{annotate(pattern.formula)}</Text>
          <Text style={styles.body}>{annotate(pattern.noteBody)}</Text>
          {figure(illustration)}
        </>;
      case "phrases":
        return entry.phrases.map((phrase, index) => <View key={index} style={styles.phrase}>
          {example({ zh: phrase.chinese ?? phrase.hanzi ?? "", pinyin: phrase.pinyin, en: phrase.english ?? phrase.meaning ?? "" })}
          {!!(phrase.context || phrase.note) && <Text style={styles.body}>{phrase.context ?? phrase.note}</Text>}
        </View>);
    }
  }

  const track = lesson.trackId?.startsWith("hsk-") ? "Mandario HSK " + lesson.trackId.slice(4) : "Elementary Comprehensive I";
  const label = `${track} · Lesson ${lesson.number}`;
  return <RevisionBookShell title={lesson.title} label={label} variant="revision"
    bookmarkKey={`mandario:revision-bookmark:${owner ?? "preview"}:${lesson.slug}`} pages={pages} renderPage={index =>
      <>
        <Text style={styles.kicker}>{label}</Text>
        <Text accessibilityRole="header" style={styles.heading}>{pages[index].title}</Text>
        {content(pages[index])}
      </>} />;
}

const styles = StyleSheet.create({
  kicker: { color: "#205648", fontWeight: "700", letterSpacing: 1.6, fontSize: 11, textTransform: "uppercase" },
  heading: { fontWeight: "700", fontSize: 25, lineHeight: 30, color: "#18181b", marginBottom: 5 },
  subheading: { fontFamily: FONTS.outfitBold, fontSize: 18, color: PAPER_THEME.ink },
  chinese: { fontFamily: FONTS.serif, fontSize: 19, color: PAPER_THEME.jade[600] },
  label: { fontFamily: FONTS.outfitSemiBold, color: PAPER_THEME.jade[700] },
  body: { color: "#27272a", fontSize: 15, lineHeight: 25 },
  warning: { fontFamily: FONTS.outfit, color: PAPER_THEME.amber[700], backgroundColor: PAPER_THEME.amber[50], padding: 10 },
  illustration: { width: "100%", height: 176 },
  word: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: PAPER_THEME.border },
  example: { borderLeftWidth: 2, borderLeftColor: "#a0bfb3", paddingLeft: 12, gap: 3 },
  phrase: { gap: 6 },
});
