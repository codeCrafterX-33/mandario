import { guideVocabulary, quizEnglish } from "../../../../lib/mini-course-quiz-english";
import { useMiniCourseQuiz } from "../../../../lib/use-mini-course-quiz";
import { quizHistory } from "../../../../lib/mini-course-quiz-history";
import { useRef, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { courseMastery, chapterAudio, miniCourseProgressSlug, type MiniChapter, type MiniCourse } from "../../../../lib/mini-course-catalog";
import { pitchPaths } from "../../../../lib/mini-course-pitch";
import Svg, { Path } from "react-native-svg";
import { miniCourseExampleAt } from "../../../../lib/chinese-number-audio-cues";
import { miniCoursePicture } from "../../../../lib/mini-course-pictures";
import { apiFetch, assetUrl } from "@/api/client";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { LaoshiMessage } from "@/components/LaoshiMessage";
import { FixedStudyHeader, StudyBackLink } from "@/components/FixedStudyHeader";
import { useTabScrollInsets } from "@/components/tabClearance";
import { LessonActivitySelector } from "@/features/learn/LessonActivitySelector";
import { CourseRubyText } from "@/features/learn/CoursePinyinText";
import { useMandarioAudio } from "@/audio/useMandarioAudio";
import { FONTS, PAPER_THEME, SPACING } from "@/theme/tokens";

import { useMiniCourseProgress, type AccountProgress } from "./useMiniCourseProgress";
import { CourseMasteryStamp } from "./MiniCourseShelf";

function PicturePrompt({ pictureKey }: { pictureKey?: string }) {
  const picture = miniCoursePicture(pictureKey);
  if (!picture) return null;

  return <Image source={{ uri: assetUrl(picture.src) }} resizeMode="contain"
    accessible accessibilityRole="image" accessibilityLabel={picture.alt} style={styles.picture} />;
}

export function MiniCourseScreen({ course }: { course: MiniCourse }) {
  const { id: courseId, chapters, title } = course;
  const progressKey = miniCourseProgressSlug(courseId);
  const router = useRouter();
  const insets = useTabScrollInsets();
  const scroll = useRef<ScrollView>(null);
  const { activity } = useLocalSearchParams<{ activity?: string }>();
  const [selected, setSelected] = useState(activity ?? chapters[0].id);
  const activities = [...chapters, { id: "final-quiz", title: "Final Quiz" }];
  const index = Math.max(0, activities.findIndex(({ id }) => id === selected));
  const { userId, getToken } = useMandarioAuth();
  const [showEnglish, setShowEnglish] = useState(true);
  const [pinyin, setPinyin] = useState(true);
  const queryClient = useQueryClient();
  const { queryKey, progress } = useMiniCourseProgress();
  const saved = progress.data?.progress[progressKey] ?? [];
  const { stamps, mastered: unlocked } = courseMastery(chapters.map(ch => ch.id), saved);
  const mastered = unlocked && saved.includes("final-quiz");
  const [earnedHere, setEarnedHere] = useState<string | null>(null);
  const audio = useMandarioAudio();

  function select(id: string) {
    audio.stop();
    setSelected(id);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  async function collect(chapterId: string, answers: string[]) {
    if (!userId) return;
    const result = await apiFetch<{ completedSteps: string[] }>("/api/learn/progress", {
      method: "POST", token: await getToken(),
      body: { type: "mini-course-stamp", courseId, chapterId, answers, expectedUserId: userId },
    });
    if (!result.completedSteps.includes(chapterId)) throw new Error("Missing saved stamp");
    saveProgress(result.completedSteps);
  }

  function saveProgress(completedSteps: string[]) {
    queryClient.setQueryData<AccountProgress>(queryKey, (old) => ({
      progress: { ...old?.progress, [progressKey]: [...new Set([...(old?.progress[progressKey] ?? []), ...completedSteps])] },
    }));
  }

  return (
    <View style={styles.root}>
      <FixedStudyHeader title={title} />
      <ScrollView ref={scroll} {...insets} contentContainerStyle={styles.content}>
        <StudyBackLink label="Learn" onPress={() => router.canGoBack() ? router.back() : router.replace("/learn")} />
        <Text style={styles.heading} accessibilityRole="header">{title}</Text>
        {progress.data && <Text style={styles.body}>{stamps.length} of {chapters.length} chapter stamps</Text>}
        {progress.isError && <Control label="Retry loading stamps" onPress={() => void progress.refetch()} />}
        <Pressable accessibilityRole="switch" accessibilityLabel="Pinyin" accessibilityState={{ checked: pinyin }} style={styles.button} onPress={() => setPinyin(!pinyin)}>
          <Text style={styles.buttonLabel}>Pinyin: {pinyin ? "On" : "Off"}</Text>
        </Pressable>
        <Pressable accessibilityRole="switch" accessibilityLabel="English meanings" accessibilityState={{ checked: showEnglish }} style={styles.button} onPress={() => setShowEnglish(value => !value)}>
          <Text style={styles.buttonLabel}>English: {showEnglish ? "On" : "Off"}</Text>
        </Pressable>
        {mastered && <CourseMasteryStamp title={title} />}
        <LaoshiMessage celebrate={mastered && earnedHere === userId}
          message={mastered ? `Well done! ${course.review}` : course.tip} />
        <LessonActivitySelector chapterMode steps={activities} currentIndex={index} stamps={mastered ? [...stamps, "final-quiz"] : stamps} onSelect={select} />
        {chapters.map((chapter, i) => (
          <View key={chapter.id} style={i === index ? styles.panel : styles.hidden}>
            <Chapter key={userId} course={course} chapter={chapter} pinyin={pinyin} showEnglish={showEnglish} earned={stamps.includes(chapter.id)}
              canSave={Boolean(progress.data)} collect={(answers) => collect(chapter.id, answers)} audio={audio} />
            <Control label={`Next · ${activities[i + 1].title}`} onPress={() => select(activities[i + 1].id)} />
          </View>
        ))}
        <View style={index === chapters.length ? styles.panel : styles.hidden}>
          <FinalQuiz key={userId} courseId={courseId} userId={userId} getToken={getToken}
            unlocked={unlocked} saved={saved} pinyin={pinyin} showEnglish={showEnglish} audio={audio} select={select}
            onSave={(steps, passed) => {
              if (passed && !mastered) setEarnedHere(userId);
              saveProgress(steps);
              scroll.current?.scrollTo({ y: 0, animated: false });
            }} />
        </View>
      </ScrollView>
    </View>
  );
}

function FinalQuiz({ courseId, userId, getToken, unlocked, saved, pinyin, showEnglish, audio, select, onSave }: {
  courseId: string;
  userId: string | null;
  getToken: ReturnType<typeof useMandarioAuth>["getToken"];
  unlocked: boolean;
  saved: string[];
  pinyin: boolean;
  showEnglish: boolean;
  audio: ReturnType<typeof useMandarioAudio>;
  select: (id: string) => void;
  onSave: (steps: string[], passed: boolean) => void;
}) {
  const [audioError, setAudioError] = useState(false);
  const [speed, setSpeed] = useState(1);
  const quiz = useMiniCourseQuiz(async payload => apiFetch("/api/learn/progress", {
    method: "POST",
    token: await getToken(),
    body: { type: "mini-course-quiz", courseId, expectedUserId: userId, ...payload },
  }), result => onSave(result.completedSteps, result.score >= 12));
  const { question, result, attempt, busy } = quiz;
  const { attempts, best } = quizHistory(saved);
  function move(index: number) {
    audio.stop();
    setAudioError(false);
    quiz.setIndex(index);
  }
  return <>
    <Text style={styles.heading} accessibilityRole="header">Final Quiz</Text>
    {!unlocked || !userId ? <Text style={styles.body}>Collect every chapter stamp to unlock the final quiz.</Text> : <>
      {attempts > 0 && <Text style={styles.body}>Best score {best}/15 · {attempts} {attempts === 1 ? "attempt" : "attempts"}</Text>}
      {result ? <>
        <Text style={styles.subheading} accessibilityLiveRegion="polite">{result.score >= 12 ? "Passed" : "Keep practising"} · {result.score}/15</Text>
        {result.review.map(item => <View key={item.id} style={styles.practice}>
          <CourseRubyText text={attempt?.questions.find(q => q.id === item.id)?.prompt ?? ""} style={styles.subheading} showPinyin={pinyin} readingSize={11} />
          <CourseRubyText text={`Correct answer · ${item.answer}`} style={styles.body} showPinyin={pinyin} readingSize={11} />
          {showEnglish && quizEnglish(item.answer) && <Text style={styles.body}>{quizEnglish(item.answer)}</Text>}
          {item.feedback && <Text style={styles.body}>{item.feedback}</Text>}
          <Control label={`Review ${item.title}`} onPress={() => select(item.chapter)} />
        </View>)}
        <Control label="Try again" disabled={busy} onPress={() => void quiz.run(false)} />
      </> : question ? <>
        <Text style={styles.body} accessibilityLiveRegion="polite">Question {quiz.index + 1} of 15 · {quiz.count} answered</Text>
        <CourseRubyText text={question.prompt} style={styles.subheading} showPinyin={pinyin} readingSize={11} />
        <PicturePrompt pictureKey={question.picture} />
        {question.audio && <View style={styles.options}>
          <Control label={audio.isPlaying ? "Stop audio" : "Hear the question"} onPress={() => {
            if (audio.isPlaying) {
              audio.stop();
              return;
            }
            setAudioError(false);
            void audio.play({ url: question.audio, text: "", rate: speed, allowPause: true, recordingOnly: true,
              onError: () => setAudioError(true) });
          }} />
          <SpeedControl speed={speed} onChange={next => { setSpeed(next); audio.changeRate(next); }} />
        </View>}
        {audioError && <Text style={styles.body} accessibilityRole="alert">Audio couldn’t load. Try again.</Text>}
        {question.options.map(option => {
          const selected = quiz.answers[question.id] === option;
          return <Pressable key={option} style={[styles.button, selected && styles.highlight]}
            accessibilityRole="radio" accessibilityState={{ checked: selected, disabled: busy }}
            disabled={busy} onPress={() => quiz.answer(option)}>
            <CourseRubyText text={option} style={styles.buttonLabel} showPinyin={pinyin} readingSize={11} />
            {showEnglish && quizEnglish(option) && <Text style={styles.body}>{quizEnglish(option)}</Text>}
          </Pressable>;
        })}
        <View style={styles.options}>
          <Control label="Previous" disabled={busy || quiz.index === 0} onPress={() => move(quiz.index - 1)} />
          <Control label="Next question" disabled={busy || quiz.index === 14} onPress={() => move(quiz.index + 1)} />
          <Control label={busy ? "Saving…" : "Submit quiz"} disabled={busy || quiz.count !== 15}
            onPress={() => { audio.stop(); void quiz.run(true); }} />
        </View>
      </> : <>
        <Text style={styles.body}>Answer 15 questions. Score at least 12 to earn your course mastery stamp.</Text>
        <Control label={busy ? "Loading…" : "Start quiz"} disabled={busy} onPress={() => void quiz.run(false)} />
      </>}
      {quiz.error && <Text accessibilityRole="alert" style={styles.body}>{quiz.error}</Text>}
    </>}
  </>;
}

function Chapter({ course, chapter, pinyin, showEnglish, earned, canSave, collect, audio }: {
  course: MiniCourse;
  chapter: MiniChapter;
  pinyin: boolean;
  showEnglish: boolean;
  earned: boolean;
  canSave: boolean;
  collect: (answers: string[]) => Promise<void>;
  audio: ReturnType<typeof useMandarioAudio>;
}) {
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [passed, setPassed] = useState<Record<number, string>>({});
  const [save, setSave] = useState<"idle" | "saving" | "error">("idle");
  const [transcripts, setTranscripts] = useState<Record<number, boolean>>({});
  const [audioError, setAudioError] = useState(false);
  const [showVocabulary, setShowVocabulary] = useState(false);
  const vocabulary = guideVocabulary(chapter.guide, chapter.examples);
  const [currentExample, setCurrentExample] = useState(-1);
  const [speed, setSpeed] = useState(1);
  const clips = chapterAudio(course, chapter);
  const playClip = (url: string | null, text: string, sequence = false) => {
    if (!url) return;
    setAudioError(false);
    setCurrentExample(-1);
    void audio.play({
      url, text, rate: speed, allowPause: true,
      recordingOnly: true,
      onProgress: sequence ? (seconds) => setCurrentExample(miniCourseExampleAt(chapter.id, chapter.examples.length, seconds)) : undefined,
      onFinished: () => setCurrentExample(-1),
      onError: () => { setCurrentExample(-1); setAudioError(true); },
    });
  };

  async function saveStamp() {
    setSave("saving");
    try {
      await collect(chapter.questions.map((_, i) => passed[i]));
      setSave("idle");
    } catch {
      setSave("error");
    }
  }

  return (
    <>
      <Text style={styles.heading} accessibilityRole="header">{chapter.title}</Text>
      {"picture" in chapter && <PicturePrompt pictureKey={chapter.picture} />}
      {chapter.guide.map((line, i) => <CourseRubyText key={line} prefix={`${i + 1}.`} text={line} showPinyin={pinyin} style={styles.body} readingSize={11} />)}
      {vocabulary.length > 0 && <>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: showVocabulary }} style={styles.button} onPress={() => setShowVocabulary(value => !value)}>
          <Text style={styles.buttonLabel}>{showVocabulary ? "Hide key words and meanings" : `Key words and meanings (${vocabulary.length})`}</Text>
        </Pressable>
        {showVocabulary && vocabulary.map(({ word, meaning }) => <View key={word} style={styles.practice}>
          <CourseRubyText text={word} showPinyin={pinyin} style={styles.subheading} readingSize={11} />
          {showEnglish && <Text style={styles.body}>{meaning}</Text>}
        </View>)}
      </>}
      <Text style={styles.subheading} accessibilityRole="header">Read and listen</Text>
      {!clips.entries.some(Boolean) && <Text style={styles.body}>Recordings are coming soon. For now, use the written prompts in Practice.</Text>}
      <View style={styles.options}>
        {chapter.examples.map(([meaning, hanzi, reading], i) => (
          <Pressable key={hanzi} disabled={!clips.entries[i]} accessibilityRole={clips.entries[i] ? "button" : "text"} accessibilityLabel={clips.entries[i] ? `Hear ${hanzi}` : undefined} style={[styles.example, audio.isPlaying && currentExample === i && styles.highlight]}
            onPress={() => playClip(clips.entries[i], hanzi)}>
            {showEnglish && <Text style={styles.body}>{meaning}</Text>}
            {course.id === "chinese-tones" && <View style={styles.options}>
              {pitchPaths(reading).map(({ path, color }, index) => (
                <Svg key={index} width={44} height={24} viewBox="0 0 44 24">
                  <Path d="M2 4H42 M2 12H42 M2 20H42" stroke={PAPER_THEME.borderStrong} />
                  <Path d={path} stroke={color} strokeWidth={3} strokeLinecap="round" fill="none" />
                </Svg>
              ))}
            </View>}
            <Text style={styles.subheading}>{hanzi}{clips.entries[i] && " ♪"}</Text>
            {!clips.entries[i] && clips.entries.some(Boolean) && <Text style={styles.body}>Audio coming soon</Text>}
            {pinyin && <Text style={styles.body}>{reading}</Text>}
          </Pressable>
        ))}
      </View>
      {course.audioRoot && <>
      {clips.sequence && <Control label="Hear the examples" onPress={() => playClip(clips.sequence, chapter.examples.map(([, text]) => text).join("。"), true)} />}
      <SpeedControl speed={speed} onChange={next => { setSpeed(next); audio.changeRate(next); }} />
      {audio.isPlaying && <Control label="Stop audio" onPress={audio.stop} />}
      </>}
      {audioError && <Text accessibilityRole="alert" style={styles.body}>Audio couldn’t load. Try again.</Text>}
      <Text style={styles.subheading} accessibilityRole="header">Practice</Text>
      {chapter.questions.map((question, i) => (
        <View key={question.prompt} style={styles.practice}>
          <CourseRubyText text={question.prompt} showPinyin={pinyin} style={styles.subheading} readingSize={11} />
          <PicturePrompt pictureKey={"picture" in question ? question.picture : undefined} />
          {question.clip && <>
            {clips.practice && <Control label="Hear the question" onPress={() => playClip(clips.practice, question.clip!)} />}
            <Control label={transcripts[i] ? "Hide audio prompt" : "Read the audio prompt"}
              onPress={() => setTranscripts({ ...transcripts, [i]: !transcripts[i] })} />
            {transcripts[i] && (chapter.examples.some(([, text]) => text === question.clip)
              ? <Text style={styles.body}>{question.clip} {pinyin && chapter.examples.find(([, text]) => text === question.clip)?.[2]}</Text>
              : <CourseRubyText text={question.clip} showPinyin={pinyin} style={styles.body} readingSize={11} />)}
          </>}
          <View style={styles.options}>
            {question.options.map((option) => (
              <Pressable key={option} accessibilityRole="radio" accessibilityLabel={option} accessibilityState={{ checked: answers[i] === option }}
                style={[styles.button, answers[i] === option && styles.selected]} onPress={() => {
                  setAnswers({ ...answers, [i]: option });
                  setChecked({ ...checked, [i]: false });
                }}>
                <CourseRubyText text={option} showPinyin={pinyin} style={styles.buttonLabel} readingSize={11} />
                {showEnglish && quizEnglish(option) && <Text style={styles.body}>{quizEnglish(option)}</Text>}
              </Pressable>
            ))}
          </View>
          <Control label="Check answer" disabled={!answers[i]} onPress={() => {
            setChecked({ ...checked, [i]: true });
            if (answers[i] === question.answer) setPassed({ ...passed, [i]: answers[i] });
          }} />
          {checked[i] && <CourseRubyText text={answers[i] === question.answer ? `Correct. ${question.feedback}` : "Try again."} showPinyin={pinyin} style={styles.body} readingSize={11} />}
        </View>
      ))}
      {earned ? <Text style={styles.buttonLabel}>✓ Chapter mastered</Text> : canSave && (
        <Control label={save === "saving" ? "Saving stamp…" : save === "error" ? "Retry saving stamp" : "Collect stamp"}
          disabled={save === "saving" || chapter.questions.some((_, i) => !passed[i])} onPress={() => void saveStamp()} />
      )}
    </>
  );
}

function SpeedControl({ speed, onChange }: { speed: number; onChange: (next: number) => void }) {
  return <Control label={`Playback speed: ${speed}×`} onPress={() => onChange(speed === 1 ? 0.8 : 1)} />;
}

function Control({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.button, disabled && styles.disabled]}>
      <Text style={styles.buttonLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  picture: { width: "100%", maxWidth: 560, aspectRatio: 3 / 2 },
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: { width: "100%", maxWidth: 760, alignSelf: "center", padding: SPACING.lg, gap: SPACING.md },
  panel: { gap: SPACING.md, padding: SPACING.lg, borderWidth: 1, borderColor: PAPER_THEME.borderStrong, borderRadius: 16, backgroundColor: PAPER_THEME.cardSolid },
  hidden: { display: "none" },
  heading: { fontFamily: FONTS.serif, color: PAPER_THEME.ink, fontSize: 28 },
  subheading: { fontFamily: FONTS.outfitBold, color: PAPER_THEME.ink, fontSize: 17 },
  body: { fontFamily: FONTS.outfit, color: PAPER_THEME.ink, fontSize: 15, lineHeight: 22 },
  options: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm },
  example: { minWidth: 96, flexGrow: 1, padding: SPACING.sm, gap: 2, borderBottomWidth: 1, borderColor: PAPER_THEME.borderStrong },
  practice: { gap: SPACING.sm, paddingVertical: SPACING.sm },
  button: { minHeight: 44, alignSelf: "flex-start", justifyContent: "center", borderWidth: 1, borderColor: PAPER_THEME.borderStrong, borderRadius: 22, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm },
  buttonLabel: { fontFamily: FONTS.outfitBold, color: PAPER_THEME.ink, fontSize: 14 },
  highlight: { backgroundColor: PAPER_THEME.vermilion[100] },
  selected: { backgroundColor: PAPER_THEME.vermilion[100], borderColor: PAPER_THEME.vermilion[600] },
  disabled: { opacity: 0.5 },
});
