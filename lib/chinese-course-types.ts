import type { ListeningEpisode } from "./listening-curriculum";

export const hskTrackIds = ['hsk-1', 'hsk-2', 'hsk-3', 'hsk-4', 'hsk-5', 'hsk-6'] as const;
export const courseTrackIds = ['elementary-1', ...hskTrackIds] as const;
export type CourseTrackId = (typeof courseTrackIds)[number];

export function isCourseTrackId(value: unknown): value is CourseTrackId {
  return courseTrackIds.some(id => id === value);
}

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
  | 'writing'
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

export type LessonWritingTask = {
  prompt: string;
  expectation: string;
  source?: string;
  timeLimits?: { readingSeconds: number; writingSeconds: number };
  model: string;
  checklist: string[];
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
  writing?: LessonWritingTask;
  phrases?: LessonDailyPhrase[];
  steps: LessonStep[];
  questions: LessonQuestion[];
};

// New lessons can be appended to an existing unit without renumbering URLs,
// vocabulary decks or saved progress belonging to later units.
export function compareLessonPlacement(a: Pick<ChineseLesson,'unitNumber'|'number'>, b: Pick<ChineseLesson,'unitNumber'|'number'>) {
  return a.unitNumber-b.unitNumber || a.number-b.number;
}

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
