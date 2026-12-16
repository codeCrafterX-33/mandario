import React, { useMemo, useState } from "react";
import { AppState, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { segmentDialogueTokens } from "../../../../lib/dialogue-words";
import { drillParams, type LessonCharacterDrills } from "../../../../lib/character-drill";
import { renderPatternSentence } from "../../../../lib/lesson-pattern";
import { splitPinyinTokens } from "../../../../lib/pinyin-typing";
import { advanceWritingClock, countWrittenHanzi, readWritingDraft, startWritingSession, writingLimits, writingPhase } from "../../../../lib/lesson-writing-session";
import { useRouter } from "expo-router";
import Svg, { Path } from "react-native-svg";
import { Bookmark, Volume2 } from "lucide-react-native";
import type { LessonStep, MobileLesson } from "@/api/types";
import { CoursePinyinText, CourseRubyText } from "./CoursePinyinText";
import { lessonTitleRuby, lessonToneColors, lessonTextSizes } from "@/features/learn/lessonPresentation";
import type { LessonAudioPrompt, LessonPlayback } from "./useLessonPlayback";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

type Props = {
  lesson: MobileLesson;
  step: LessonStep;
  savedHanzi: Set<string>;
  showPinyin: boolean;
  largeText: boolean;
  extraLargeText?: boolean;
  onAudioPrompt?: (prompt: LessonAudioPrompt | null) => void;
  playback: LessonPlayback;
  writingOwner?: string | null;
  hasCharacterLabSet?: boolean;
  characterDrills?: LessonCharacterDrills;
  initialWord?: string;
  onWordReady?: (offset: number) => void;
  onPass: () => void;
  onToggleSaveWord: (word: {
    hanzi: string;
    pinyin: string;
    meaning: string;
  }) => void;
};

// Keep the dock in sync with the visible, playable prompt. The keyed step
// owns its selection; leaving it also cancels the previous dock's session.
function useAudioPrompt(publish: Props["onAudioPrompt"], prompt?: LessonAudioPrompt) {
  const { text, label, role } = prompt ?? {};
  React.useEffect(() => {
    if (!text || !publish) return;
    publish({ text, label, role });
    return () => publish(null);
  }, [publish, text, label, role]);
}

export function LessonStepView({
  lesson,
  step,
  savedHanzi,
  showPinyin,
  largeText,
  extraLargeText,
  onAudioPrompt,
  playback,
  writingOwner,
  hasCharacterLabSet,
  characterDrills,
  initialWord,
  onWordReady,
  onPass,
  onToggleSaveWord,
}: Props) {
  const router = useRouter();
  const styles = extraLargeText ? largestStyles : largeText ? largerStyles : baseStyles;
  const { start, cancel: stopPrompt } = playback;
  const [sceneIndex, setSceneIndex] = useState(0);
  const [selectedLine, setSelectedLine] = useState(0);
  const [selectedText, setSelectedText] = useState<string | undefined>(initialWord);
  const sectionY = React.useRef(0);
  const [englishHints, setEnglishHints] = useState(true);
  const [withColors, setWithColors] = useState(false);
  const [rolePlay, setRolePlay] = useState(false);
  const [revealedTurns, setRevealedTurns] = useState<number[]>([]);
  const [wordFocus, setWordFocus] = useState<MobileLesson["words"][number] | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [questionsDone, setQuestionsDone] = useState(false);
  const [builderPicked, setBuilderPicked] = useState<Record<string, number[]>>({});
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});

  let prompt: LessonAudioPrompt | undefined;
  if (step.kind === "words") {
    const word = selectedText ?? lesson.words[0]?.hanzi;
    if (word) prompt = { text: word, label: "Hear it in Chinese" };
  } else if (step.kind === "grammar" || step.kind === "phrases") {
    const phrase = lesson.phrases?.[0];
    const text = selectedText ?? (step.kind === "grammar" ? lesson.grammar?.[0]?.examples[0]?.zh : phrase?.chinese ?? phrase?.hanzi);
    if (text) prompt = { text, label: `Hear “${text}”` };
  } else if (step.kind === "characters") {
    const character = selectedText ?? lesson.characters?.[0]?.hanzi;
    if (character) prompt = { text: character, label: `Hear ${character}` };
  } else if (step.kind === "dialogue") {
    const lines = lesson.texts?.[sceneIndex]?.lines ?? lesson.dialogue;
    const line = lines[selectedLine];
    if (line && (!rolePlay || !line.isLearnerTurn || revealedTurns.includes(selectedLine))) {
      prompt = { text: line.chinese, role: selectedLine % 2 ? "male" : "female", label: "Hear selected line" };
    }
  } else if (step.kind === "exercises" && !questionsDone) {
    const item = lesson.exercises?.[questionIndex];
    const picked = selectedAnswers[`${step.id}-${questionIndex}`];
    if (item?.kind === "listening" && item.audioText) {
      prompt = { text: item.audioText, label: "Play listening prompt" };
    } else if (item?.kind === "dialogue-reply" && item.speakerLine) {
      prompt = { text: item.speakerLine, label: "Hear Speaker A" };
    } else if (item?.kind === "fill-blank" && picked === item.answer) {
      const text = (item.sentenceBefore ?? "") + item.options[picked].text + (item.sentenceAfter ?? "");
      prompt = { text, label: "Hear complete sentence" };
    }
  }
  useAudioPrompt(onAudioPrompt, prompt);

  function exerciseLink(word?: string) {
    const exercise = word ? characterDrills?.words[word] : characterDrills?.set;
    if (!exercise || exercise.activity !== step.id) return null;
    const label = word ? `Write ${word}` : "Practise this lesson’s characters";
    return <Pressable accessibilityRole="link" accessibilityLabel={label}
      style={({pressed}) => [styles.drillLink, pressed && { opacity: 0.7 }]}
      onPress={() => {
        stopPrompt();
        router.push({ pathname: "/learn/characters", params: drillParams(lesson.slug, exercise, word) });
      }}>
      <Text style={styles.drillLabel}>{label} →</Text>
    </Pressable>;
  }

  const playCourseText = (text: string, role: "female" | "male" = "female") => {
    if (step.kind === "words" || step.kind === "grammar" || step.kind === "phrases" || step.kind === "characters") {
      setSelectedText(text);
    }
    void start({ text, role });
  };

  if (step.kind === "phonetics" && lesson.phonetics) {
    return <Phonetics phonetics={lesson.phonetics} play={playCourseText} styles={styles} onAudioPrompt={onAudioPrompt} />;
  }

  if (step.kind === "words") {
    return (
      <View style={styles.section} onLayout={e => { sectionY.current = e.nativeEvent.layout.y; }}>
        {exerciseLink()}
        {lesson.words.map((word) => {
          const isSaved = savedHanzi.has(word.hanzi);
          return (
            <View key={word.hanzi} style={styles.card}
              onLayout={initialWord !== word.hanzi ? undefined : event => {
                const y = event.nativeEvent.layout.y;
                requestAnimationFrame(() => onWordReady?.(sectionY.current + y));
              }}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.hanziLg}>{word.hanzi}</Text>
                  {showPinyin ? (
                    <Text style={styles.pinyin}>{word.pinyin}</Text>
                  ) : null}
                </View>
                <View style={styles.iconRow}>
                  <Pressable
                    style={styles.audioBtn}
                    accessibilityRole="button" accessibilityLabel={`Play ${word.hanzi}`}
                    onPress={() => playCourseText(word.hanzi)}
                  >
                    <Volume2 color={PAPER_THEME.vermilion[600]} size={16} />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={isSaved ? `Remove ${word.hanzi} from Word Bank` : `Save ${word.hanzi} to Word Bank`}
                    style={[
                      styles.audioBtn,
                      isSaved && { backgroundColor: PAPER_THEME.jade[50] },
                    ]}
                    onPress={() =>
                      onToggleSaveWord({
                        hanzi: word.hanzi,
                        pinyin: word.pinyin,
                        meaning: word.meaning,
                      })
                    }
                  >
                    <Bookmark
                      color={
                        isSaved
                          ? PAPER_THEME.jade[600]
                          : PAPER_THEME.subtle
                      }
                      fill={isSaved ? PAPER_THEME.jade[600] : "transparent"}
                      size={16}
                    />
                  </Pressable>
                </View>
              </View>
              <Text style={styles.meaning}>{word.meaning}</Text>
              {word.hint ? <Text style={styles.muted}>{word.hint}</Text> : null}
              {word.example ? (
                <Pressable
                  accessibilityRole="button" accessibilityLabel={`Play example ${word.example.zh}`}
                  style={[styles.exampleBox, selectedText === word.example.zh && styles.exampleActive]}
                  onPress={() => playCourseText(word.example!.zh)}
                >
                  <ExampleAudio text={word.example.zh} styles={styles} />
                  {showPinyin ? (
                    <Text style={styles.examplePinyin}>
                      {word.example.pinyin}
                    </Text>
                  ) : null}
                  <Text style={styles.muted}>{word.example.en}</Text>
                </Pressable>
              ) : null}
              {exerciseLink(word.hanzi)}
            </View>
          );
        })}
      </View>
    );
  }

  if (step.kind === "grammar" && lesson.grammar) {
    const ruby = { showPinyin, readingSize: styles.grammarReading.fontSize };
    return (
      <View style={styles.grammarList}>
        {lesson.grammar.map((g, index) => (
          <View key={g.id} style={[styles.studySheet, styles.grammarCard]}>
            <View style={styles.grammarHead}>
              <Text style={styles.pointBadge}>Point {index + 1}</Text>
              <CourseRubyText {...ruby} heading style={styles.grammarTitle} text={g.title} />
            </View>
            {g.formula ? (
              <View style={styles.formulaBox}>
                <CourseRubyText {...ruby} prefix="Formula:" style={styles.grammarBody} text={g.formula} />
              </View>
            ) : null}
            <CourseRubyText {...ruby} style={styles.grammarBody} text={g.summary} />
            {g.examples.map((ex, i) => (
              <Pressable
                key={i}
                accessibilityRole="button" accessibilityLabel={`Play example ${ex.zh}`}
                accessibilityState={{ selected: ex.zh === prompt?.text }}
                style={[styles.studySheet, styles.grammarExample, ex.zh === prompt?.text && styles.grammarActive]}
                onPress={() => playCourseText(ex.zh)}
              >
                <View style={styles.rowBetween}>
                  <Text style={styles.grammarHanzi}>{ex.zh}</Text>
                  <Volume2 size={18} color="#175a67" />
                </View>
                {showPinyin && <Text style={styles.examplePinyin}>
                  {splitPinyinTokens(ex.pinyin).map(({ text, tone }, index) => (
                    <Text key={index} style={tone ? {
                      color: lessonToneColors[tone], fontWeight: tone === 5 ? "600" : "700",
                    } : undefined}>{text}</Text>
                  ))}
                </Text>}
                <Text style={styles.muted}>{ex.en}</Text>
              </Pressable>
            ))}
            {g.watchOut ? (
              <View style={styles.grammarTip}>
                <CourseRubyText {...ruby} prefix="Watch out:" style={styles.grammarCaution} text={g.watchOut} />
              </View>
            ) : null}
          </View>
        ))}
      </View>
    );
  }

  if (step.kind === "pattern" && lesson.pattern) {
    return <PatternPlayground pattern={lesson.pattern} showPinyin={showPinyin} styles={styles}
      play={playCourseText} stop={stopPrompt} onAudioPrompt={onAudioPrompt} />;
  }

  if (step.kind === "dialogue") {
    const scenes = lesson.texts?.length ? lesson.texts : [{ title: "Dialogue", lines: lesson.dialogue }];
    const scene = scenes[sceneIndex] ?? scenes[0];
    const pinyinText = (pinyin: string) => <Text style={styles.pinyin}>
      {withColors ? splitPinyinTokens(pinyin).map((token, index) => (
        <Text key={index} style={token.tone ? { color: lessonToneColors[token.tone] } : undefined}>{token.text}</Text>
      )) : pinyin}
    </Text>;
    const controls = [
      { label: "English hints", on: englishHints, toggle: () => setEnglishHints(!englishHints) },
      { label: "Tone colors", on: withColors, toggle: () => setWithColors(!withColors) },
      { label: "Role-play mode", on: rolePlay, toggle: () => { stopPrompt(); setRolePlay(!rolePlay); setRevealedTurns([]); } },
    ];
    return (
      <View style={styles.section}>
        {scenes.length > 1 && (
          <View style={styles.chipRow}>
            {scenes.map((entry, index) => (
              <Pressable key={entry.title} accessibilityRole="tab" accessibilityState={{ selected: sceneIndex === index }}
                style={[styles.chip, sceneIndex === index && styles.chipActive]}
                onPress={() => { stopPrompt(); setSceneIndex(index); setSelectedLine(0); setRevealedTurns([]); setWordFocus(null); }}>
                <Text style={[styles.chipText, sceneIndex === index && styles.chipTextActive]}>{entry.title}</Text>
              </Pressable>
            ))}
          </View>
        )}
        {scene.setting ? <Text style={styles.muted}>{scene.setting}</Text> : null}
        <View style={styles.chipRow}>
          {controls.map(({ label, on, toggle }) => <Pressable key={label} accessibilityRole="checkbox"
            accessibilityState={{ checked: on }} style={[styles.chip, on && styles.chipActive]} onPress={toggle}>
            <Text style={[styles.chipText, on && styles.chipTextActive]}>{label}</Text>
          </Pressable>)}
        </View>
        <Text style={styles.muted}>Tap an underlined word to see its meaning or save it to your Word Bank.</Text>
        {scene.lines.map((line, idx) => {
          const masked = rolePlay && line.isLearnerTurn && !revealedTurns.includes(idx);
          return <View key={`${sceneIndex}:${idx}`}
            style={[styles.card, line.isLearnerTurn && { borderColor: PAPER_THEME.vermilion[300], backgroundColor: PAPER_THEME.vermilion[50] }]}>
            <View style={styles.rowBetween}>
              <Text style={styles.badge}>{line.speaker}{line.isLearnerTurn ? " · Your turn" : ""}</Text>
              {!masked && <Pressable accessibilityRole="button" accessibilityLabel={`Play ${line.chinese}`} style={styles.audioBtn}
                onPress={() => { setSelectedLine(idx); void playCourseText(line.chinese, idx % 2 === 0 ? "female" : "male"); }}>
                <Volume2 color={PAPER_THEME.vermilion[600]} size={16} />
              </Pressable>}
            </View>
            {masked ? (
              <Pressable accessibilityRole="button" onPress={() => setRevealedTurns(previous => [...previous, idx])}>
                <Text style={styles.hanziMd}>Say this line aloud, then tap to peek ↗</Text>
              </Pressable>
            ) : <>
              <Text style={styles.hanziMd}>
                {segmentDialogueTokens(line.chinese, lesson.words).map(({ text, word }, index) =>
                  word ? <Text key={index} accessibilityRole="button" accessibilityLabel={`Inspect ${word.hanzi}`}
                    style={{ textDecorationLine: "underline", color: PAPER_THEME.vermilion[700] }}
                    onPress={() => setWordFocus(word)}>{text}</Text> : text)}
              </Text>
              {showPinyin ? pinyinText(line.pinyin) : null}
            </>}
            {englishHints && <Text style={styles.muted}>{masked ? "Hint: " + line.english : line.english}</Text>}
          </View>;
        })}
        {wordFocus && <View style={styles.exampleBox}>
          <View style={styles.rowBetween}>
            <Text accessibilityRole="header" style={styles.hanziMd}>{wordFocus.hanzi}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`Hear ${wordFocus.hanzi}`} style={styles.audioBtn}
              onPress={() => void playCourseText(wordFocus.hanzi)}>
              <Volume2 color={PAPER_THEME.vermilion[600]} size={16} />
            </Pressable>
          </View>
          {pinyinText(wordFocus.pinyin)}
          <Text style={styles.body}>{wordFocus.meaning}</Text>
          <Text style={styles.muted}>{wordFocus.hint}</Text>
          <Pressable accessibilityRole="button" style={styles.togglePill} onPress={() => onToggleSaveWord(wordFocus)}>
            <Text style={styles.togglePillText}>{savedHanzi.has(wordFocus.hanzi) ? "Remove from Word Bank" : "Save word"}</Text>
          </Pressable>
        </View>}
      </View>
    );
  }

  if (step.kind === "characters" && lesson.characters) {
    return (
      <View style={styles.section}>
        {exerciseLink()}
        {lesson.characters.map((ch) => (
          <View key={ch.hanzi} style={styles.card}>
            <View style={styles.rowBetween}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Play ${ch.hanzi}`} style={styles.hearCharacter}
                onPress={() => playCourseText(ch.hanzi)}>
                <Text style={styles.hanziLg}>{ch.hanzi}</Text>
                <Volume2 size={18} color="#175a67" />
              </Pressable>
              {!characterDrills?.set && lesson.trackId?.startsWith("hsk-") && (hasCharacterLabSet ?? (lesson.trackId === "hsk-1" || lesson.trackId === "hsk-2")) && <Pressable
                style={styles.togglePill}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: "/learn/characters", params: { level: lesson.trackId!.slice(-1), lesson: lesson.slug } })}
              >
                <Text style={styles.togglePillText}>Practice strokes</Text>
              </Pressable>}
            </View>
            <Text style={styles.pinyin}>
              {showPinyin ? `${ch.pinyin} · ` : ""}{ch.meaning}
            </Text>
            <Text style={styles.body}>{ch.focus}</Text>
            <Text style={styles.muted}>{ch.strokeNote}</Text>
          </View>
        ))}
      </View>
    );
  }

  if (step.kind === "builder" && lesson.builders) {
    return (
      <View style={styles.section}>
        {lesson.builders.map((b) => {
          const picked = builderPicked[b.id] ?? [];
          const accepted = [b.answerOrder, ...(b.acceptedOrders ?? [])];
          const isComplete = picked.length === b.tokens.length;
          const isCorrect =
            isComplete &&
            accepted.some(
              (order) =>
                order.length === picked.length &&
                order.every((v, i) => v === picked[i]),
            );
          return (
            <View key={b.id} style={styles.card}>
              <Text style={styles.cardTitle}>{b.prompt}</Text>
              <Text style={styles.muted}>{b.english}</Text>
              <View style={styles.assembledBox}>
                <Text style={styles.hanziMd}>
                  {picked.length
                    ? picked.map((i) => b.tokens[i]?.zh).join(" ")
                    : "Tap words below in order…"}
                </Text>
              </View>
              <View style={styles.chipRow}>
                {b.tokens.map((tok, idx) => {
                  const used = picked.includes(idx);
                  return (
                    <Pressable
                      key={idx}
                      style={[styles.chip, used && styles.chipActive]}
                      onPress={() =>
                        setBuilderPicked((prev) => ({
                          ...prev,
                          [b.id]: used
                            ? picked.filter((i) => i !== idx)
                            : [...picked, idx],
                        }))
                      }
                    >
                      <Text
                        style={[
                          styles.chipText,
                          used && styles.chipTextActive,
                        ]}
                      >
                        {tok.zh}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {isComplete ? (
                <Text
                  style={[
                    styles.feedback,
                    {
                      color: isCorrect
                        ? PAPER_THEME.jade[600]
                        : PAPER_THEME.vermilion[600],
                    },
                  ]}
                >
                  {isCorrect
                    ? "Correct sentence order!"
                    : "Not quite — tap tokens to adjust the order."}
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>
    );
  }

  if (step.kind === "writing" && lesson.writing) {
    const storageKey = writingOwner ? `mandario:lesson-writing:v1:${writingOwner}:${lesson.slug}` : null;
    return <WritingActivity task={lesson.writing} storageKey={storageKey} styles={styles} />;
  }

  if (step.kind === "phrases" && lesson.phrases) {
    return (
      <View style={styles.section}>
        {lesson.phrases.map((p, idx) => {
          const zh = p.chinese ?? p.hanzi ?? "";
          return (
            <Pressable
              key={idx}
              accessibilityRole="button" accessibilityLabel={`Play ${zh}`}
              accessibilityState={{ selected: zh === prompt?.text }}
              style={[styles.card, zh === prompt?.text && styles.exampleActive]}
              onPress={() => playCourseText(zh)}
            >
              <View style={styles.rowBetween}>
                <Text style={styles.hanziMd}>{zh}</Text>
                <Volume2 color={PAPER_THEME.vermilion[600]} size={16} />
              </View>
              {showPinyin && <Text style={styles.pinyin}>{p.pinyin}</Text>}
              <Text style={styles.body}>{p.english ?? p.meaning ?? ""}</Text>
              {p.note ? <Text style={styles.muted}>{p.note}</Text> : null}
            </Pressable>
          );
        })}
      </View>
    );
  }

  const challenge = step.kind === "challenge";
  const sequential = challenge || step.kind === "exercises";
  if (sequential && questionsDone) return (
    <View style={styles.tipCard}>
      <Text accessibilityLiveRegion="polite" style={styles.tipTitle}>{challenge ? "✓ Mission stamp collected" : "✓ Exercises complete"}</Text>
      {!challenge && <Pressable accessibilityRole="button" style={styles.togglePill} onPress={() => {
        setQuestionsDone(false); setQuestionIndex(0); setSelectedAnswers({});
      }}><Text style={styles.togglePillText}>Redo exercises</Text></Pressable>}
    </View>
  );

  const reading = { showPinyin, pinyinStyle: styles.pinyin };
  const quizItems =
    step.kind === "exercises" && lesson.exercises?.length
      ? lesson.exercises
      : lesson.questions;

  function audioButton(label: string, text: string) {
    return (
      <Pressable accessibilityRole="button" style={styles.togglePill} onPress={() => playCourseText(text)}>
        <Text style={styles.togglePillText}>{label}</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.section}>
      {quizItems.map((q, qIdx) => {
        if (sequential && qIdx !== questionIndex) return null;
        const key = `${step.id}-${qIdx}`;
        const picked = selectedAnswers[key];
        const correct = picked === q.answer;
        const exercise = step.kind === "exercises" ? lesson.exercises?.[qIdx] : undefined;
        const sentence = exercise?.kind === "fill-blank"
          ? `${exercise.sentenceBefore ?? ""}${exercise.options[picked]?.text ?? "___"}${exercise.sentenceAfter ?? ""}`
          : null;
        return (
          <View key={key} style={styles.card}>
            <Text style={styles.badge}>{exercise?.badge ?? "QUESTION"} · {qIdx + 1} / {quizItems.length}</Text>
            <CoursePinyinText {...reading} style={styles.cardTitle} text={q.prompt} />
            {sentence && <CoursePinyinText {...reading} style={styles.hanziMd} text={sentence} />}
            {exercise?.kind === "listening" && exercise.audioText && (
              <>
                {audioButton("Play listening prompt", exercise.audioText)}
                {correct ? (
                  <View style={styles.exampleBox}>
                    <Text style={styles.badge}>Transcript:</Text>
                    <CoursePinyinText {...reading} style={styles.exampleZh} text={exercise.audioText} />
                  </View>
                ) : showPinyin ? (
                  <ListeningPinyinHint key={exercise.id} text={exercise.audioText} styles={styles} />
                ) : null}
              </>
            )}
            {exercise?.kind === "dialogue-reply" && exercise.speakerLine && (
              <>
                <Text style={styles.badge}>SPEAKER A</Text>
                <CoursePinyinText {...reading} style={styles.hanziMd} text={exercise.speakerLine} />
                {audioButton("Hear Speaker A", exercise.speakerLine)}
              </>
            )}
            {exercise?.englishHint && (exercise.kind !== "listening" || correct) && (
              <CoursePinyinText {...reading} style={styles.muted} text={exercise.englishHint} />
            )}
            {exercise?.kind !== "listening" && q.chinese ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`Play ${q.chinese}`} onPress={() => playCourseText(q.chinese!)}>
                <ExampleAudio text={q.chinese} styles={styles} showPinyin={showPinyin} />
              </Pressable>
            ) : null}
            <View style={{ gap: 8 }}>
              {q.options.map((opt, optIdx) => {
                const isPicked = picked === optIdx;
                const isRight = optIdx === q.answer;
                const borderColor =
                  picked === undefined
                    ? PAPER_THEME.border
                    : isRight && (correct || !sequential)
                      ? PAPER_THEME.jade[500]
                      : isPicked
                        ? PAPER_THEME.vermilion[500]
                        : PAPER_THEME.border;
                return (
                  <Pressable
                    key={optIdx}
                    accessibilityRole="button" accessibilityLabel={opt.text}
                    accessibilityState={{ selected: isPicked, disabled: sequential && correct }}
                    disabled={sequential && correct}
                    style={[styles.optionBtn, { borderColor }]}
                    onPress={() =>
                      setSelectedAnswers((prev) => ({ ...prev, [key]: optIdx }))
                    }
                  >
                    <CoursePinyinText {...reading} style={styles.body} text={opt.text} />
                  </Pressable>
                );
              })}
            </View>
            {picked !== undefined && (
              <CoursePinyinText {...reading} accessibilityLiveRegion="polite" style={styles.muted}
                text={(correct ? "✓ " : "Try another: ") + q.options[picked].explanation} />
            )}
            {correct && sentence && audioButton("Hear complete sentence", sentence)}
            {sequential && correct && (
              <Pressable accessibilityRole="button" style={styles.togglePill} onPress={() => {
                stopPrompt();
                if (qIdx + 1 < quizItems.length) setQuestionIndex(qIdx + 1);
                else { setQuestionsDone(true); if (challenge) onPass(); }
              }}>
                <Text style={styles.togglePillText}>{qIdx + 1 < quizItems.length ? (challenge ? "Next situation →" : "Next exercise →") : (challenge ? "Collect your mission stamp" : "Finish exercises →")}</Text>
              </Pressable>
            )}
          </View>
        );
      })}
    </View>
  );
}

const baseStyles = StyleSheet.create({
  section: { gap: SPACING.md },
  drillLink: { alignSelf: "flex-start", minHeight: 48, justifyContent: "center", maxWidth: "100%" },
  drillLabel: { fontFamily: FONTS.outfitSemiBold, color: PAPER_THEME.jade[700], fontSize: 16, textDecorationLine: "underline" },
  card: {
    backgroundColor: PAPER_THEME.cardSolid,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
    padding: SPACING.lg,
    gap: 8,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  iconRow: { flexDirection: "row", gap: 8 },
  badge: {
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: PAPER_THEME.vermilion[600],
  },
  hanziLg: { fontSize: 32, fontWeight: "600", color: PAPER_THEME.ink },
  hanziMd: { fontSize: 22, fontWeight: "600", color: PAPER_THEME.ink },
  pinyin: { fontFamily: FONTS.monoMedium, fontSize: 14, color: PAPER_THEME.vermilion[600] },
  meaning: { fontFamily: FONTS.outfitSemiBold, fontSize: 16, color: PAPER_THEME.ink },
  cardTitle: { fontFamily: FONTS.serif, fontSize: 22, color: PAPER_THEME.ink },
  body: { fontFamily: FONTS.outfit, fontSize: 14, lineHeight: 21, color: PAPER_THEME.ink },
  muted: { fontFamily: FONTS.outfit, fontSize: 13, lineHeight: 19, color: PAPER_THEME.muted },
  audioBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: PAPER_THEME.vermilion[50],
    alignItems: "center",
    justifyContent: "center",
  },
  togglePill: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: PAPER_THEME.borderStrong,
    backgroundColor: PAPER_THEME.card,
  },
  togglePillText: { fontFamily: FONTS.monoMedium, fontSize: 11, color: PAPER_THEME.ink },
  exampleBox: {
    backgroundColor: PAPER_THEME.bg,
    borderRadius: RADII.md,
    padding: SPACING.md,
    gap: 3,
  },
  hearCharacter: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  exampleActive: { backgroundColor: "#e0eeeb", borderColor: "#175a67" },
  exampleZh: { fontSize: 16, color: PAPER_THEME.ink, flexShrink: 1 },
  examplePinyin: { fontFamily: FONTS.mono, fontSize: 12, color: PAPER_THEME.vermilion[600] },
  grammarList: { gap: 18 },
  studySheet: {
    backgroundColor: "#fbf7ec", borderColor: "#cdbfa9", borderWidth: 1, borderLeftWidth: 3, borderLeftColor: "#ad705c",
    borderTopLeftRadius: 5, borderBottomLeftRadius: 5, borderTopRightRadius: 16, borderBottomRightRadius: 16,
    shadowColor: "#5b432a", shadowOpacity: 0.1, shadowOffset: { width: 2, height: 3 }, shadowRadius: 0, elevation: 1,
  },
  grammarCard: { padding: SPACING.lg, gap: 10 },
  grammarHead: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 10 },
  pointBadge: { fontSize: 11, fontWeight: "700", color: "#28261f", backgroundColor: "#eee7d6",
    borderRadius: 99, overflow: "hidden", paddingVertical: 4, paddingHorizontal: 10 },
  grammarTitle: { fontFamily: Platform?.OS === "android" ? "serif" : "Georgia", fontSize: 22, color: "#28261f" },
  grammarReading: { fontSize: 12 },
  formulaBox: { backgroundColor: "#fffaf0", borderColor: "#e6dfd0", borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  grammarBody: { fontSize: 14, lineHeight: 23, color: "#464035" },
  grammarExample: { padding: 14, gap: 4 },
  grammarHanzi: { color: "#28261f", fontSize: 20, fontWeight: "600", flexShrink: 1 },
  grammarActive: { backgroundColor: "#f6dfac", borderColor: "#28261f", borderLeftColor: "#28261f" },
  grammarTip: { backgroundColor: "#f8e6df", borderRadius: 10, paddingVertical: 10, paddingHorizontal: 12 },
  grammarCaution: { fontSize: 13, lineHeight: 21, color: "#6e3529" },
  assembledBox: {
    backgroundColor: PAPER_THEME.bg,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
    padding: SPACING.md,
    gap: 4,
  },
  patternLabel: { color: "#655e52", fontSize: 11, fontWeight: "600", marginBottom: 7 },
  patternChoice: { color: "#29271f", fontSize: 14, fontWeight: "500", flexShrink: 1 },
  patternHanzi: { color: "#28261f", fontSize: 29, fontWeight: "700", textAlign: "center" },
  patternPinyin: { color: "#28261f", fontSize: 16, textAlign: "center" },
  patternCopy: { color: "#28261f", fontSize: 15, lineHeight: 24 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: PAPER_THEME.borderStrong,
    backgroundColor: PAPER_THEME.cardSolid,
  },
  chipActive: { backgroundColor: PAPER_THEME.ink, borderColor: PAPER_THEME.ink },
  chipText: { fontFamily: FONTS.outfitMedium, fontSize: 13, color: PAPER_THEME.ink },
  chipTextActive: { color: "#ffffff" },
  tipCard: {
    backgroundColor: PAPER_THEME.jade[50],
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: PAPER_THEME.jade[200],
    padding: SPACING.md,
    gap: 4,
  },
  tipTitle: { fontFamily: FONTS.monoBold, fontSize: 11, color: PAPER_THEME.jade[700] },
  optionBtn: {
    padding: SPACING.md,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    backgroundColor: PAPER_THEME.bg,
  },
  feedback: { fontFamily: FONTS.outfitSemiBold, fontSize: 13 },

});


function scaledStyles(factor: number) {
  return Object.fromEntries(Object.entries(baseStyles).map(([key, style]) => [
    key, "fontSize" in style ? {
      ...style, fontSize: Math.round(style.fontSize * factor),
      ...("lineHeight" in style ? { lineHeight: Math.round(style.lineHeight * factor) } : {}),
    } : style,
  ])) as typeof baseStyles;
}
const largerStyles = scaledStyles(lessonTextSizes[1].scale);
const largestStyles = scaledStyles(lessonTextSizes[2].scale);

function ExampleAudio({ text, styles, showPinyin = false }: { text: string; styles: typeof baseStyles; showPinyin?: boolean }) {
  return <View style={styles.rowBetween}>
    <View style={{ flex: 1 }}>
      <CoursePinyinText text={text} showPinyin={showPinyin} style={styles.exampleZh} pinyinStyle={styles.pinyin} />
    </View>
    <Volume2 size={18} color="#175a67" />
  </View>;
}

// Keep the peek local: switching off Pinyin or leaving this question resets it.
function ListeningPinyinHint({ text, styles }: { text: string; styles: typeof baseStyles }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
        style={[styles.togglePill, { minHeight: 44, justifyContent: "center" }]}
        onPress={() => setExpanded(value => !value)}>
        <Text style={styles.togglePillText}>{expanded ? "Hide Pinyin hint" : "Peek Pinyin hint"}</Text>
      </Pressable>
      {expanded && (
        <View accessibilityLiveRegion="polite" style={styles.exampleBox}>
          <CoursePinyinText text={text} showPinyin pinyinOnly style={styles.exampleZh} pinyinStyle={styles.pinyin} />
        </View>
      )}
    </>
  );
}

function PatternPlayground({ pattern, showPinyin, styles, play, stop, onAudioPrompt }: {
  pattern: NonNullable<MobileLesson["pattern"]>;
  showPinyin: boolean;
  styles: typeof baseStyles;
  play: (text: string) => void;
  stop: () => void;
  onAudioPrompt: Props["onAudioPrompt"];
}) {
  const [selections, setSelections] = useState<Record<string, number>>({});
  const [open, setOpen] = useState<string | null>(null);
  const { chinese, pinyin, english } = useMemo(() => renderPatternSentence(pattern, selections), [pattern, selections]);
  useAudioPrompt(onAudioPrompt, { text: chinese, label: "Hear it in Chinese" });
  const optionLabel = (option: { zh: string; pinyin: string }) => `${option.zh} (${option.pinyin})`;
  const ruby = showPinyin ? lessonTitleRuby(chinese, pinyin) : null;
  return <View>
    <Text style={patternStyles.caption}>Pattern formula</Text>
    <View style={patternStyles.formula}>
      <Text style={[styles.patternCopy, { fontWeight: "700" }]}>{pattern.formula}</Text>
    </View>
    <View style={patternStyles.fields}>
      {pattern.slots.map(slot => {
        const expanded = open === slot.id;
        const index = selections[slot.id] ?? 0;
        const selected = optionLabel(slot.options[index]);
        return <View key={slot.id}>
          <Text style={styles.patternLabel}>{slot.label}</Text>
          <View style={patternStyles.field}>
            <Pressable accessibilityRole="combobox" accessibilityLabel={slot.label}
              accessibilityValue={{ text: selected }} accessibilityState={{ expanded }}
              style={[patternStyles.trigger, expanded && { borderColor: "#175a67" }]}
              onPress={() => setOpen(expanded ? null : slot.id)}>
              <Text style={styles.patternChoice}>{selected}</Text>
              <Svg width={16} height={16} viewBox="0 0 16 16" accessible={false}>
                <Path d={expanded ? "M3 10l5-5 5 5" : "M3 6l5 5 5-5"} stroke="#175a67" strokeWidth={1.6} fill="none" />
              </Svg>
            </Pressable>
            {slot.suffix ? <Text style={patternStyles.suffix}>{slot.suffix}</Text> : null}
          </View>
          {expanded && <View accessibilityRole="radiogroup" accessibilityLabel={slot.label} style={patternStyles.menu}>
            {slot.options.map((option, i) => <Pressable key={i}
              accessibilityRole="radio" accessibilityLabel={optionLabel(option)}
              accessibilityState={{ checked: index === i }}
              style={[patternStyles.option, index === i && { backgroundColor: "#e0eeeb" }]}
              onPress={() => {
                if (index !== i) {
                  stop();
                  setSelections(previous => ({ ...previous, [slot.id]: i }));
                }
                setOpen(null);
              }}>
              <Text style={styles.patternChoice}>{optionLabel(option)}</Text>
              {index === i && <Text style={{ color: "#175a67" }}>✓</Text>}
            </Pressable>)}
          </View>}
        </View>;
      })}
    </View>
    <View style={patternStyles.result}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Hear ${chinese}`}
        style={patternStyles.ruby} onPress={() => play(chinese)}>
        {ruby ? ruby.map(({ glyph, reading, tone }, i) => (
          <View key={i} style={{ alignItems: "center" }}>
            {reading ? <Text style={{ color: lessonToneColors[tone], fontSize: styles.patternChoice.fontSize,
              fontWeight: "700" }}>{reading}</Text> : null}
            <Text style={styles.patternHanzi}>{glyph}</Text>
          </View>
        )) : <Text style={styles.patternHanzi}>{chinese}</Text>}
        <Volume2 size={19} color="#175a67" />
      </Pressable>
      {showPinyin && <Text style={styles.patternPinyin}>
        {splitPinyinTokens(pinyin).map((token, i) => <Text key={i} style={token.tone ? {
          color: lessonToneColors[token.tone], fontWeight: "700",
        } : undefined}>{token.text}</Text>)}
      </Text>}
      <Text style={[styles.patternChoice, { textAlign: "center" }]}>{english}</Text>
    </View>
    <View style={patternStyles.note}>
      <Text style={[styles.patternCopy, { fontWeight: "700" }]}>{pattern.noteTitle}</Text>
      <Text style={styles.patternCopy}>{pattern.noteBody}</Text>
    </View>
  </View>;
}

const patternStyles = StyleSheet.create({
  caption: { fontSize: 12, color: "#665e50", letterSpacing: 1, textTransform: "uppercase", marginBottom: 10 },
  formula: { alignSelf: "flex-start", maxWidth: "100%", backgroundColor: "#eee7d6", paddingHorizontal: 12,
    paddingVertical: 6, borderRadius: 18, marginBottom: 16 },
  fields: { backgroundColor: "#d4e5e5", borderRadius: 18, paddingHorizontal: 10, paddingVertical: 20, gap: 12 },
  field: { flexDirection: "row", gap: 10, alignItems: "center" },
  trigger: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44,
    backgroundColor: "#fffcf5", borderColor: "#c6b9a4", borderWidth: 1, borderRadius: 6, gap: 8,
    paddingHorizontal: 14, paddingVertical: 10 },
  suffix: { color: "#28261f", fontSize: 22 },
  menu: { marginTop: 6, backgroundColor: "#fffcf5", borderWidth: 1, borderColor: "#cdbda5", borderRadius: 9, padding: 6 },
  option: { flexDirection: "row", alignItems: "center", minHeight: 44, justifyContent: "space-between",
    paddingVertical: 10, paddingHorizontal: 12, gap: 8, borderRadius: 4 },
  result: { paddingHorizontal: 10, paddingVertical: 35, gap: 15, alignItems: "center" },
  ruby: { flexDirection: "row", alignItems: "flex-end", justifyContent: "center", flexWrap: "wrap",
    minHeight: 44, columnGap: 3, rowGap: 8 },
  note: { padding: 20, borderRadius: 14, gap: 6, backgroundColor: "#eee7d6" },
});

type Draft = ReturnType<typeof readWritingDraft>;
const writingSaves = new Map<string, Promise<void>>();

function WritingActivity({ task, storageKey, styles }: {
  task: NonNullable<MobileLesson["writing"]>;
  storageKey: string | null;
  styles: typeof baseStyles;
}) {
  const value = React.useRef<Draft>({ draft: "", session: null });
  const [snapshot, setSnapshot] = useState(value.current);
  const [now, setNow] = useState(Date.now);
  const [ready, setReady] = useState(!storageKey);
  const [saveError, setSaveError] = useState(false);
  const mounted = React.useRef(true);
  const input = React.useRef<TextInput>(null);

  React.useEffect(() => {
    mounted.current = true;
    if (storageKey) {
      void (writingSaves.get(storageKey)?.catch(() => {}) ?? Promise.resolve())
        .then(() => AsyncStorage.getItem(storageKey))
        .then(raw => {
          if (!mounted.current) return;
          const restored = readWritingDraft(raw);
          const current = Date.now();
          value.current = { ...restored, session: advanceWritingClock(task, restored.session, current) };
          setSnapshot(value.current);
          setNow(current);
          setReady(true);
        }, () => {
          if (mounted.current) {
            setSaveError(true);
            setReady(true);
          }
        });
    }
    return () => { mounted.current = false; };
    // The activity is keyed by its learner, lesson and step.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  const update = React.useCallback((next: Draft) => {
    value.current = next;
    setSnapshot(next);
    if (!storageKey) return;
    const write = (writingSaves.get(storageKey)?.catch(() => {}) ?? Promise.resolve())
      .then(() => AsyncStorage.setItem(storageKey, JSON.stringify(next)));
    writingSaves.set(storageKey, write);
    const settle = (failed: boolean) => {
      if (writingSaves.get(storageKey) !== write) return;
      writingSaves.delete(storageKey);
      if (mounted.current) setSaveError(failed);
    };
    void write.then(() => settle(false), () => settle(true));
  }, [storageKey]);

  const session = snapshot.session;
  const deadline = session && session.phase !== "review" ? session.deadlineMs : undefined;
  React.useEffect(() => {
    if (!ready || deadline === undefined) return;
    function tick() {
      const current = Date.now();
      const latest = value.current;
      const next = advanceWritingClock(task, latest.session, current);
      if (next !== latest.session) update({ ...latest, session: next });
      setNow(current);
    }
    tick();
    const interval = setInterval(tick, 250);
    const active = AppState.addEventListener("change", state => { if (state === "active") tick(); });
    return () => { clearInterval(interval); active.remove(); };
  }, [deadline, ready, task, update]);

  const phase = writingPhase(task, snapshot.draft, session);
  const limits = writingLimits(task);
  const count = countWrittenHanzi(snapshot.draft);
  const seconds = deadline === undefined ? 0 : Math.ceil(Math.max(0, deadline - now) / 1_000);
  const compare = () => update({ ...value.current, session: { phase: "review" } });
  function beginWriting() {
    const current = Date.now();
    // Starting early gives the same writing allowance as the website. A
    // delayed tap after a deadline cannot grant more time.
    const next = startWritingSession(task, current, phase === "read" && deadline !== undefined
      ? Math.min(current, deadline) : undefined);
    update({ ...value.current, session: next });
    if (next.phase === "write") requestAnimationFrame(() => input.current?.focus());
  }

  const action = (label: string, onPress: () => void, disabled = false) =>
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
      onPress={onPress} style={[styles.togglePill, disabled && { opacity: 0.5 }]}>
      <Text style={styles.togglePillText}>{label}</Text>
    </Pressable>;

  if (!ready) return <Text style={styles.muted}>Loading your writing practice…</Text>;
  return (
    <View style={styles.card}>
      <Text style={styles.badge}>WRITING TASK</Text>
      <Text style={styles.cardTitle}>{task.prompt}</Text>
      <Text style={styles.body}>{task.expectation}</Text>
      {deadline !== undefined && (phase === "read" || phase === "write") && (
        <Text style={styles.badge}>{phase === "read" ? "Reading" : "Writing"} time left · {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</Text>
      )}
      {task.source && (phase === "read" || phase === "review") && (
        <View style={styles.exampleBox}>
          <Text accessibilityRole="header" style={styles.cardTitle}>Source passage</Text>
          <Text style={styles.exampleZh}>{task.source}</Text>
        </View>
      )}
      {phase === "ready" && limits && <>
        <Text style={styles.body}>Read for up to {limits.readingSeconds / 60} minutes, then write for up to {limits.writingSeconds / 60} minutes from memory.</Text>
        {action("Start timed reading", () => {
          const current = Date.now();
          setNow(current);
          update({ ...value.current, session: { phase: "read", deadlineMs: current + limits.readingSeconds * 1_000 } });
        })}
      </>}
      {phase === "read" && action("Hide passage and start writing", beginWriting)}
      {(phase === "write" || phase === "review") && <>
        <Text style={styles.badge}>Your response in Chinese</Text>
        <TextInput ref={input} accessibilityLabel="Your response in Chinese" multiline maxLength={5_000}
          editable={phase === "write"} value={snapshot.draft} textAlignVertical="top"
          onChangeText={draft => {
            const latest = value.current;
            if (advanceWritingClock(task, latest.session, Date.now()) !== latest.session) return;
            if (latest.session?.phase !== "review") update({ ...latest, draft });
          }}
          style={[styles.body, styles.exampleBox, { minHeight: 150, color: PAPER_THEME.ink }]} />
        <Text style={styles.muted}>{count} Chinese {count === 1 ? "character" : "characters"}</Text>
        {phase === "write" && action("Compare with a model response", compare, !snapshot.draft.trim())}
      </>}
      {phase === "review" && <View style={styles.exampleBox}>
        <Text style={styles.cardTitle} accessibilityRole="header">Model response</Text>
        <Text style={styles.exampleZh}>{task.model}</Text>
        <Text style={styles.badge}>Review your response</Text>
        {task.checklist.map((item, index) => <Text style={styles.body} key={index}>• {item}</Text>)}
        {action("Revise my response", beginWriting)}
      </View>}
      {saveError && <>
        <Text accessibilityLiveRegion="polite" style={styles.muted}>This device couldn’t save your writing draft.</Text>
        {action("Retry saving draft", () => update({ ...value.current }))}
      </>}
    </View>
  );
}

function Phonetics({ phonetics, play, styles, onAudioPrompt }: {
  onAudioPrompt: Props["onAudioPrompt"];
  phonetics: NonNullable<MobileLesson["phonetics"]>;
  play: (text: string) => void;
  styles: typeof baseStyles;
}) {
  const [mode, setMode] = useState<"explore" | "ear">("explore");
  const [sound, setSound] = useState(0);
  const [round, setRound] = useState(0);
  const [guess, setGuess] = useState<number>();
  const [score, setScore] = useState(0);
  const items = phonetics.items;
  const target = (round + 1) % Math.max(1, items.length);
  const correct = guess === target;
  const item = items[mode === "ear" ? target : sound];
  const done = round === items.length;
  useAudioPrompt(onAudioPrompt, item && (mode === "explore" || !done) ? {
    text: item.chinese, label: mode === "ear" ? "Play mystery sound" : "Hear it in Chinese",
  } : undefined);
  if (!item) return null;

  function control(label: string, onPress: () => void, selected = false, disabled = false) {
    return <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled}
      style={[styles.chip, selected && styles.chipActive]} onPress={onPress}>
      <Text style={[styles.chipText, selected && styles.chipTextActive]}>{label}</Text>
    </Pressable>;
  }

  return <View style={styles.section}>
    <View style={styles.chipRow}>
      {control("Explore sounds", () => setMode("explore"), mode === "explore")}
      {control("Blind ear test", () => setMode("ear"), mode === "ear")}
    </View>
    {mode === "explore" ? <>
      <View style={styles.chipRow}>
        {items.map((entry, index) => control(entry.label, () => setSound(index), index === sound))}
      </View>
      <View style={styles.card}>
        <Text style={styles.badge}>{item.badge}</Text>
        {item.contourPath && <Svg viewBox="0 0 200 120" width={130} height={72} accessible={false}>
          <Path d={item.contourPath} stroke="#175a67" strokeWidth={9} strokeLinecap="round" fill="none" />
        </Svg>}
        <Text style={styles.hanziLg}>{item.chinese}</Text>
        <Text style={styles.pinyin}>{item.pinyin} · {item.meaning}</Text>
        <Text style={styles.body}>{item.hint}</Text>
        {control(`Play ${item.chinese}`, () => play(item.chinese))}
      </View>
      <View style={styles.tipCard}><Text style={styles.tipTitle}>{phonetics.tipTitle}</Text><Text style={styles.body}>{phonetics.tipBody}</Text></View>
    </> : done ? <View style={styles.card}>
      <Text style={styles.cardTitle}>{score} / {items.length} on the first try</Text>
      {control("Run blind ear test again", () => { setRound(0); setGuess(undefined); setScore(0); })}
    </View> : <View style={styles.card}>
      <Text style={styles.badge}>LISTENING CHECK {round + 1} / {items.length}</Text>
      <Text style={styles.cardTitle}>Listen without reading. Which sound did you hear?</Text>
      {control("Play mystery sound", () => play(item.chinese))}
      <View style={styles.chipRow}>{items.map((entry, index) => control(`${entry.chinese} · ${entry.badge}`, () => {
        if (guess === undefined && target === index) setScore(score + 1);
        setGuess(index);
      }, guess === index, correct))}</View>
      {guess !== undefined && <Text accessibilityLiveRegion="polite" style={styles.body}>
        {correct ? `Spot on! That was ${item.chinese} (${item.pinyin}).` : "Not quite. Listen again and notice the pitch shape."}
      </Text>}
      {correct && control(round + 1 === items.length ? "Finish ear test" : "Next sound →", () => { setRound(round + 1); setGuess(undefined); })}
    </View>}
  </View>;
}
