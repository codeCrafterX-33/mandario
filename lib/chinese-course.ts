import manifestData from '@/content/course/elementary-1/manifest.json';
import hsk1ManifestData from '@/content/course/hsk-1/manifest.json';
import lesson01 from '@/content/course/elementary-1/lessons/lesson-01.json';
import lesson02 from '@/content/course/elementary-1/lessons/lesson-02.json';
import lesson03 from '@/content/course/elementary-1/lessons/lesson-03.json';
import lesson04 from '@/content/course/elementary-1/lessons/lesson-04.json';
import lesson05 from '@/content/course/elementary-1/lessons/lesson-05.json';
import lesson06 from '@/content/course/elementary-1/lessons/lesson-06.json';
import lesson07 from '@/content/course/elementary-1/lessons/lesson-07.json';
import lesson08 from '@/content/course/elementary-1/lessons/lesson-08.json';
import lesson09 from '@/content/course/elementary-1/lessons/lesson-09.json';
import lesson10 from '@/content/course/elementary-1/lessons/lesson-10.json';
import lesson11 from '@/content/course/elementary-1/lessons/lesson-11.json';
import lesson12 from '@/content/course/elementary-1/lessons/lesson-12.json';
import lesson13 from '@/content/course/elementary-1/lessons/lesson-13.json';
import lesson14 from '@/content/course/elementary-1/lessons/lesson-14.json';
import lesson15 from '@/content/course/elementary-1/lessons/lesson-15.json';
import lesson16 from '@/content/course/elementary-1/lessons/lesson-16.json';
import lesson17 from '@/content/course/elementary-1/lessons/lesson-17.json';
import lesson18 from '@/content/course/elementary-1/lessons/lesson-18.json';
import lesson19 from '@/content/course/elementary-1/lessons/lesson-19.json';
import lesson20 from '@/content/course/elementary-1/lessons/lesson-20.json';
import lesson21 from '@/content/course/elementary-1/lessons/lesson-21.json';
import lesson22 from '@/content/course/elementary-1/lessons/lesson-22.json';
import lesson23 from '@/content/course/elementary-1/lessons/lesson-23.json';
import lesson24 from '@/content/course/elementary-1/lessons/lesson-24.json';
import lesson25 from '@/content/course/elementary-1/lessons/lesson-25.json';
import lesson26 from '@/content/course/elementary-1/lessons/lesson-26.json';
import lesson27 from '@/content/course/elementary-1/lessons/lesson-27.json';
import lesson28 from '@/content/course/elementary-1/lessons/lesson-28.json';
import lesson29 from '@/content/course/elementary-1/lessons/lesson-29.json';
import lesson30 from '@/content/course/elementary-1/lessons/lesson-30.json';
import hsk1Lesson01 from '@/content/course/hsk-1/lessons/lesson-01.json';
import hsk1Lesson02 from '@/content/course/hsk-1/lessons/lesson-02.json';
import { listeningEpisodes as readyListeningEpisodes, type ListeningEpisode } from '@/lib/listening-curriculum';
import hsk1Lesson03 from '@/content/course/hsk-1/lessons/lesson-03.json';
import hsk1Lesson04 from '@/content/course/hsk-1/lessons/lesson-04.json';
import hsk1Lesson05 from '@/content/course/hsk-1/lessons/lesson-05.json';
import hsk1Lesson06 from '@/content/course/hsk-1/lessons/lesson-06.json';
import hsk1Lesson07 from '@/content/course/hsk-1/lessons/lesson-07.json';
import hsk1Lesson08 from '@/content/course/hsk-1/lessons/lesson-08.json';
import hsk1Lesson09 from '@/content/course/hsk-1/lessons/lesson-09.json';
import hsk1Lesson10 from '@/content/course/hsk-1/lessons/lesson-10.json';
import hsk1Lesson11 from '@/content/course/hsk-1/lessons/lesson-11.json';
import hsk1Lesson12 from '@/content/course/hsk-1/lessons/lesson-12.json';

import hsk2ManifestData from '@/content/course/hsk-2/manifest.json';
import hsk2Lesson01 from '@/content/course/hsk-2/lessons/lesson-01.json';
import hsk2Lesson02 from '@/content/course/hsk-2/lessons/lesson-02.json';
import hsk2Lesson03 from '@/content/course/hsk-2/lessons/lesson-03.json';
import hsk2Lesson04 from '@/content/course/hsk-2/lessons/lesson-04.json';
import hsk2Lesson05 from '@/content/course/hsk-2/lessons/lesson-05.json';
import hsk2Lesson06 from '@/content/course/hsk-2/lessons/lesson-06.json';
import hsk2Lesson07 from '@/content/course/hsk-2/lessons/lesson-07.json';
import hsk2Lesson08 from '@/content/course/hsk-2/lessons/lesson-08.json';
import hsk2Lesson09 from '@/content/course/hsk-2/lessons/lesson-09.json';
import hsk2Lesson10 from '@/content/course/hsk-2/lessons/lesson-10.json';
import hsk2Lesson11 from '@/content/course/hsk-2/lessons/lesson-11.json';
import hsk2Lesson12 from '@/content/course/hsk-2/lessons/lesson-12.json';

import hsk3ManifestData from '@/content/course/hsk-3/manifest.json';
import hsk3Lesson01 from '@/content/course/hsk-3/lessons/lesson-01.json';
import hsk3Lesson02 from '@/content/course/hsk-3/lessons/lesson-02.json';
import hsk3Lesson03 from '@/content/course/hsk-3/lessons/lesson-03.json';
import hsk3Lesson04 from '@/content/course/hsk-3/lessons/lesson-04.json';
import hsk3Lesson05 from '@/content/course/hsk-3/lessons/lesson-05.json';
import hsk3Lesson06 from '@/content/course/hsk-3/lessons/lesson-06.json';
import hsk3Lesson07 from '@/content/course/hsk-3/lessons/lesson-07.json';
import hsk3Lesson08 from '@/content/course/hsk-3/lessons/lesson-08.json';
import hsk3Lesson09 from '@/content/course/hsk-3/lessons/lesson-09.json';
import hsk3Lesson10 from '@/content/course/hsk-3/lessons/lesson-10.json';
import hsk3Lesson11 from '@/content/course/hsk-3/lessons/lesson-11.json';
import hsk3Lesson12 from '@/content/course/hsk-3/lessons/lesson-12.json';

export type CourseTrackId = 'elementary-1' | 'hsk-1' | 'hsk-2' | 'hsk-3';
export type CourseColor = 'coral' | 'blue' | 'jade' | 'amber';

export type LessonStepKind =
  | 'phonetics'
  | 'words'
  | 'grammar'
  | 'pattern'
  | 'dialogue'
  | 'characters'
  | 'builder'
  | 'exercises'
  | 'phrases'
  | 'challenge';

export type LessonWord = {
  hanzi: string;
  pinyin: string;
  acceptedPinyin?: string[];
  meaning: string;
  hint: string;
  pos?: string;
  image?: { src: string; alt: string };
  example?: { zh: string; pinyin: string; en: string };
};

export type LessonGrammarPoint = {
  id: string;
  title: string;
  formula?: string;
  summary: string;
  examples: { zh: string; pinyin: string; en: string }[];
  watchOut?: string;
};

export type LessonText = {
  title: string;
  setting?: string;
  lines: LessonDialogueLine[];
};

export type PhoneticsItem = {
  id: string;
  label: string;
  badge: string;
  chinese: string;
  pinyin: string;
  meaning: string;
  hint: string;
  contourPath?: string;
};

export type LessonPhonetics = {
  mode: 'tones' | 'contrasts';
  items: PhoneticsItem[];
  tipTitle: string;
  tipBody: string;
  tipAudioText?: string;
  tipAudioPinyin?: string;
  tipAudioEnglish?: string;
  tipExamples?: Array<{ zh: string; pinyin: string; en: string }>;
};

export type PatternSlotOption = {
  zh: string;
  pinyin: string;
  en: string;
};

export type PatternSlot = {
  id: string;
  label: string;
  suffix?: string;
  options: PatternSlotOption[];
};

export type LessonPattern = {
  formula: string;
  slots: PatternSlot[];
  zhTemplate: string;
  pinyinTemplate: string;
  enTemplate: string;
  noteTitle: string;
  noteBody: string;
};

export type LessonDialogueLine = {
  speaker: string;
  chinese: string;
  pinyin: string;
  english: string;
  isLearnerTurn?: boolean;
};

export type LessonCharacter = {
  hanzi: string;
  pinyin: string;
  meaning: string;
  focus: string;
  strokeNote: string;
  paths: string[];
};

export type LessonBuilderItem = {
  id: string;
  prompt: string;
  english: string;
  tokens: { zh: string; pinyin: string }[];
  answerOrder: number[];
  acceptedOrders?: number[][];
  acceptedTexts?: string[];
  explanation: string;
};

export type LessonExerciseKind = 'fill-blank' | 'listening' | 'dialogue-reply';

export type LessonExerciseItem = {
  id: string;
  kind: LessonExerciseKind;
  badge: string;
  prompt: string;
  sentenceBefore?: string;
  sentenceAfter?: string;
  speakerLine?: string;
  englishHint?: string;
  audioText?: string;
  options: { text: string; explanation: string }[];
  answer: number;
};

export type LessonDailyPhrase = {
  chinese: string;
  pinyin: string;
  english: string;
  context: string;
};

export type LessonQuestion = {
  id: string;
  prompt: string;
  chinese?: string;
  options: { text: string; explanation: string }[];
  answer: number;
};

export type LessonStep = {
  id: string;
  title: string;
  eyebrow: string;
  kind: LessonStepKind;
  intro: string;
};

export type ChineseLesson = {
  listening?: ListeningEpisode;
  listeningEpisodes?: ListeningEpisode[];
  trackId?: CourseTrackId;
  slug: string;
  number: number;
  unitNumber: number;
  title: string;
  chinese: string;
  pinyin: string;
  subtitle: string;
  minutes: number;
  color: CourseColor;
  defaultPinyin?: boolean;
  goals: string[];
  words: LessonWord[];
  dialogue: LessonDialogueLine[];
  texts?: LessonText[];
  grammar?: LessonGrammarPoint[];
  phonetics?: LessonPhonetics;
  pattern?: LessonPattern;
  characters?: LessonCharacter[];
  builders?: LessonBuilderItem[];
  exercises?: LessonExerciseItem[];
  phrases?: LessonDailyPhrase[];
  steps: LessonStep[];
  questions: LessonQuestion[];
};

export type RoadmapLessonEntry = {
  number: number;
  slug: string;
  chinese: string;
  pinyin: string;
  title: string;
  grammarFocus: string[];
  status: 'ready' | 'coming-soon';
};

export type CourseUnit = {
  number: number;
  title: string;
  subtitle: string;
  phase: string;
  color: CourseColor;
  lessons: RoadmapLessonEntry[];
  milestone?: {
    title: string;
    summary: string;
    hskLinkLabel?: string;
    hskHref?: string;
  };
};

export type CourseTrack = {
  id: CourseTrackId;
  badge: string;
  title: string;
  chineseTitle: string;
  subtitle: string;
  syllabusEyebrow: string;
  syllabusHeading: string;
  noteTitle: string;
  noteBody: string;
  units: CourseUnit[];
  lessons: ChineseLesson[];
};

// Original Mandario activities following the topic progression in Developing
// Chinese, Elementary Comprehensive I. No scanned book pages or answer keys.
export const courseUnits: CourseUnit[] = manifestData.units as CourseUnit[];

export const courseRoadmap: RoadmapLessonEntry[] = courseUnits.flatMap(
  (unit) => unit.lessons,
);

export const chineseLessons: ChineseLesson[] = (
  [
    lesson01,
    lesson02,
    lesson03,
    lesson04,
    lesson05,
    lesson06,
    lesson07,
    lesson08,
    lesson09,
    lesson10,
    lesson11,
    lesson12,
    lesson13,
    lesson14,
    lesson15,
    lesson16,
    lesson17,
    lesson18,
    lesson19,
    lesson20,
    lesson21,
    lesson22,
    lesson23,
    lesson24,
    lesson25,
    lesson26,
    lesson27,
    lesson28,
    lesson29,
    lesson30,
  ] as ChineseLesson[]
)
  .map((lesson) => ({ ...lesson, trackId: 'elementary-1' as const }))
  .sort((a, b) => a.number - b.number);

export const hsk1Units: CourseUnit[] = hsk1ManifestData.units as CourseUnit[];

export const hsk1Lessons: ChineseLesson[] = (
  [
    hsk1Lesson01,
    hsk1Lesson02,
    hsk1Lesson03,
    hsk1Lesson04,
    hsk1Lesson05,
    hsk1Lesson06,
    hsk1Lesson07,
    hsk1Lesson08,
    hsk1Lesson09,
    hsk1Lesson10,
    hsk1Lesson11,
    hsk1Lesson12,
  ] as ChineseLesson[]
)
  .map((lesson) => {
    const episodes = readyListeningEpisodes.filter(episode => episode.trackId === 'hsk-1' && episode.prerequisite === lesson.slug);
    return { ...lesson, trackId: 'hsk-1' as const, ...(episodes.length ? { listening: episodes[0], listeningEpisodes: episodes } : {}) };
  })
  .sort((a, b) => a.number - b.number);

export const hsk2Units = hsk2ManifestData.units as CourseUnit[];
export const hsk2Lessons: ChineseLesson[] = ([hsk2Lesson01, hsk2Lesson02, hsk2Lesson03, hsk2Lesson04, hsk2Lesson05, hsk2Lesson06, hsk2Lesson07, hsk2Lesson08, hsk2Lesson09, hsk2Lesson10, hsk2Lesson11, hsk2Lesson12] as ChineseLesson[])
  .map((lesson) => {
    const episodes = readyListeningEpisodes.filter(episode => episode.trackId === 'hsk-2' && episode.prerequisite === lesson.slug);
    return { ...lesson, trackId: 'hsk-2' as const, ...(episodes.length ? { listening: episodes[0], listeningEpisodes: episodes } : {}) };
  })
  .sort((a, b) => a.number - b.number);

export const hsk3Units = hsk3ManifestData.units as CourseUnit[];
export const hsk3Lessons: ChineseLesson[] = ([hsk3Lesson01, hsk3Lesson02, hsk3Lesson03, hsk3Lesson04, hsk3Lesson05, hsk3Lesson06, hsk3Lesson07, hsk3Lesson08, hsk3Lesson09, hsk3Lesson10, hsk3Lesson11, hsk3Lesson12] as ChineseLesson[])
  .map((lesson) => {
    const episodes = readyListeningEpisodes.filter(episode => episode.trackId === 'hsk-3' && episode.prerequisite === lesson.slug);
    return { ...lesson, trackId: 'hsk-3' as const, ...(episodes.length ? { listening: episodes[0], listeningEpisodes: episodes } : {}) };
  })
  .sort((a, b) => a.number - b.number);

export const courseTracks: Record<CourseTrackId, CourseTrack> = {
  'hsk-3': {
    id: 'hsk-3', badge: 'MANDARIO HSK 3', title: 'Mandario HSK 3',
    chineseTitle: '实用汉语 · HSK 3 级',
    subtitle: 'Connect ideas and handle everyday life with confidence',
    syllabusEyebrow: '12-LESSON HSK 3 SYLLABUS',
    syllabusHeading: 'Table of Contents · Three Units',
    noteTitle: 'Build on everything you know.',
    noteBody: 'Explore all twelve original lessons, from plans and friendships to journeys, shared experiences, and independent learning. Practise the full HSK 3 vocabulary and grammar pathway with illustrated word cards, listening, writing, and unit checkpoints.',
    units: hsk3Units, lessons: hsk3Lessons,
  },
  'hsk-2': {
    id: 'hsk-2', badge: 'MANDARIO HSK 2', title: 'Mandario HSK 2',
    chineseTitle: '实用汉语 · HSK 2 级',
    subtitle: 'Build on HSK 1 with richer everyday conversations',
    syllabusEyebrow: '12-LESSON HSK 2 SYLLABUS',
    syllabusHeading: 'Table of Contents · Three Units',
    noteTitle: 'Your next step after HSK 1.',
    noteBody: 'Explore routines, shared plans, comparisons, and journeys through original Mandarin conversations. All 12 lessons are ready to study. The full pathway builds toward 300 cumulative HSK words.',
    units: hsk2Units, lessons: hsk2Lessons,
  },
  'elementary-1': {
    id: 'elementary-1',
    badge: 'ELEMENTARY COMPREHENSIVE I',
    title: 'Elementary Comprehensive I',
    chineseTitle: '发展汉语 · 初级综合',
    subtitle: '30-lesson structured pathway from first tones to everyday fluency',
    syllabusEyebrow: '30-LESSON ELEMENTARY SYLLABUS',
    syllabusHeading: 'Table of Contents · Six Units',
    noteTitle: 'A textbook-inspired path, made for exploring.',
    noteBody:
      'These original Mandario activities follow the topic and grammar progression of Developing Chinese, Elementary Comprehensive Course I. All 6 units (30 complete lessons) are live now with studio neural Mandarin audio on every clip, interactive chapter workbooks, and account-synced progress stamps.',
    units: courseUnits,
    lessons: chineseLessons,
  },
  'hsk-1': {
    id: 'hsk-1',
    badge: 'MANDARIO HSK 1 · NEW',
    title: 'Mandario HSK 1',
    chineseTitle: '实用汉语 · HSK 1 级',
    subtitle: '12-mission real-world pathway to HSK 1 fluency',
    syllabusEyebrow: '12-MISSION HSK 1 SYLLABUS',
    syllabusHeading: 'Table of Contents · Three Units',
    noteTitle: 'Independently authored for HSK 1 mastery.',
    noteBody:
      'Mandario HSK 1 is an original, real-world Chinese curriculum built around HSK 1 proficiency goals, vocabulary, and everyday situations. All 12 missions across Units 1–3 are live now with studio neural Mandarin audio, tone-sandhi drills, and synced progress stamps.',
    units: hsk1Units,
    lessons: hsk1Lessons,
  },
};

export const courseTrackList: CourseTrack[] = [
  courseTracks['elementary-1'],
  courseTracks['hsk-1'],
  courseTracks['hsk-2'],
  courseTracks['hsk-3'],
];

export const allCourseLessons: ChineseLesson[] = [
  ...chineseLessons,
  ...hsk1Lessons,
  ...hsk2Lessons,
  ...hsk3Lessons,
];

export function resolveCourseTrack(raw?: string | null): CourseTrack {
  return raw === 'hsk-1' || raw === 'hsk-2' || raw === 'hsk-3' ? courseTracks[raw] : courseTracks['elementary-1'];
}

export function findChineseLesson(slug: string): ChineseLesson | undefined {
  return allCourseLessons.find((lesson) => lesson.slug === slug);
}

export function findNextChineseLesson(slug: string): ChineseLesson | undefined {
  const lesson = findChineseLesson(slug);
  if (!lesson) return undefined;
  const trackLessons = courseTracks[lesson.trackId ?? 'elementary-1'].lessons;
  const index = trackLessons.findIndex((item) => item.slug === slug);
  if (index < 0 || index >= trackLessons.length - 1) return undefined;
  return trackLessons[index + 1];
}

export function gradeLessonAnswer(question: LessonQuestion, answer: number): boolean {
  return Number.isInteger(answer) && answer === question.answer;
}

export function gradeExerciseAnswer(
  exercise: LessonExerciseItem,
  answer: number,
): boolean {
  return Number.isInteger(answer) && answer === exercise.answer;
}

export function renderPatternSentence(
  pattern: LessonPattern,
  selections: Record<string, number>,
): { chinese: string; pinyin: string; english: string } {
  let chinese = pattern.zhTemplate;
  let pinyin = pattern.pinyinTemplate;
  let english = pattern.enTemplate;

  for (const slot of pattern.slots) {
    const rawIndex = selections[slot.id] ?? 0;
    const index =
      Number.isInteger(rawIndex) && rawIndex >= 0 && rawIndex < slot.options.length
        ? rawIndex
        : 0;
    const option = slot.options[index];
    const token = `{${slot.id}}`;
    chinese = chinese.replaceAll(token, option.zh);
    pinyin = pinyin.replaceAll(token, option.pinyin);
    english = english.replaceAll(token, option.en);
  }

  return {
    chinese: chinese.trim(),
    pinyin: pinyin.replace(/\s+([.?])/g, '$1').trim(),
    english: english.replace(/\s+/g, ' ').replace(/\s+([.?])/g, '$1').trim(),
  };
}

export function gradeSentenceBuilder(
  item: LessonBuilderItem,
  chosenIndices: number[],
): boolean {
  const candidateOrders = [item.answerOrder, ...(item.acceptedOrders ?? [])];
  for (const order of candidateOrders) {
    if (
      chosenIndices.length === order.length &&
      chosenIndices.every((value, idx) => value === order[idx])
    ) {
      return true;
    }
  }
  const chosenText = chosenIndices.map((idx) => item.tokens[idx]?.zh ?? '').join('');
  if (!chosenText) return false;
  const expectedText = item.answerOrder.map((idx) => item.tokens[idx]?.zh ?? '').join('');
  if (chosenText === expectedText) return true;
  return (item.acceptedTexts ?? []).some((alt) => chosenText === alt);
}
