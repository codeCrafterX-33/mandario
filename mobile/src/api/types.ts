import type { LessonCharacterDrills } from "../../../lib/character-drill";

export type MobileBootstrapResponse = {
  clerkConfigured: boolean;
  databaseConfigured: boolean;
  previewMode: boolean;
  authenticated: boolean;
  user: {
    id: string;
    email: string | null;
    firstName: string | null;
    lastName: string | null;
    imageUrl: string | null;
  } | null;
  accessGranted: boolean;
  learningGoal: {
    trackId: string;
    targetDate: string | null;
  } | null;
  lastLessonSlug?: string | null;
  courseAction?: MobileBootstrapResponse["nextAction"];
  activeExam?: { attemptId: string; slug: string; title: string; expiresAt: string } | null;
  stats: {
    dueWords?: number;
    completedExams: number;
    averageScore: number | null;
    bestScore: number | null;
    activeAttempts: number;
    masteredWords: number;
    savedWordsCount: number;
    completedLessons: number;
  };
  nextAction: {
    title: string;
    detail: string;
    href: string;
    action: string;
  };
};

export type CourseRoadmapMetadata = {
  syllabusEyebrow: string;
  syllabusHeading: string;
  noteTitle: string;
  noteBody: string;
  coverage?: string;
  milestones: Record<string, {
    title: string; summary: string; hskLinkLabel?: string; hskHref?: string;
  }>;
  lessons: Record<string, {
    grammarFocus: string[]; stepIds: string[]; goals: string[]; questionCount: number;
  }>;
};

export type CourseTrackSummary = {
  roadmap?: CourseRoadmapMetadata;
  id: string;
  badge: string;
  title: string;
  chineseTitle: string;
  subtitle: string;
  lessonCount: number;
  totalLessons?: number;
  units: Array<{
    number: number;
    title: string;
    subtitle: string;
    phase: string;
    color: "coral" | "blue" | "jade" | "amber";
  }>;
  lessons: Array<{
    slug: string;
    number: number;
    unitNumber: number;
    title: string;
    chinese: string;
    pinyin: string;
    subtitle: string;
    minutes: number;
    color: "coral" | "blue" | "jade" | "amber";
    wordCount: number;
    stepCount: number;
  }>;
};

export type MobileCoursesResponse = {
  tracks: CourseTrackSummary[];
  progress: Record<string, string[]>;
  savedWords: Array<{ hanzi: string; pinyin: string; meaning: string }>;
  previewMode: boolean;
};

export type LessonStepKind =
  | "phonetics"
  | "words"
  | "grammar"
  | "pattern"
  | "dialogue"
  | "characters"
  | "builder"
  | "exercises"
  | "writing"
  | "phrases"
  | "challenge";

export type LessonStep = {
  id: string;
  title: string;
  eyebrow: string;
  kind: LessonStepKind;
  intro: string;
};

export type MobileLesson = {
  defaultPinyin?: boolean;
  trackId?: string;
  slug: string;
  number: number;
  unitNumber: number;
  title: string;
  chinese: string;
  pinyin: string;
  subtitle: string;
  minutes: number;
  color: "coral" | "blue" | "jade" | "amber";
  goals: string[];
  words: Array<{
    hanzi: string;
    pinyin: string;
    meaning: string;
    hint: string;
    pos?: string;
    example?: { zh: string; pinyin: string; en: string };
  }>;
  dialogue: Array<{
    speaker: string;
    chinese: string;
    pinyin: string;
    english: string;
    isLearnerTurn?: boolean;
  }>;
  texts?: Array<{
    title: string;
    setting?: string;
    lines: Array<{
      speaker: string;
      chinese: string;
      pinyin: string;
      english: string;
      isLearnerTurn?: boolean;
    }>;
  }>;
  grammar?: Array<{
    id: string;
    title: string;
    formula?: string;
    summary: string;
    examples: Array<{ zh: string; pinyin: string; en: string }>;
    watchOut?: string;
  }>;
  phonetics?: {
    mode: "tones" | "contrasts";
    items: Array<{
      id: string;
      label: string;
      badge: string;
      contourPath?: string;
      chinese: string;
      pinyin: string;
      meaning: string;
      hint: string;
    }>;
    tipTitle: string;
    tipBody: string;
  };
  pattern?: {
    formula: string;
    slots: Array<{
      id: string;
      label: string;
      suffix?: string;
      options: Array<{ zh: string; pinyin: string; en: string }>;
    }>;
    zhTemplate: string;
    pinyinTemplate: string;
    enTemplate: string;
    noteTitle: string;
    noteBody: string;
  };
  characters?: Array<{
    hanzi: string;
    pinyin: string;
    meaning: string;
    focus: string;
    strokeNote: string;
  }>;
  builders?: Array<{
    id: string;
    prompt: string;
    english: string;
    tokens: Array<{ zh: string; pinyin: string }>;
    answerOrder: number[];
    acceptedOrders?: number[][];
  }>;
  exercises?: Array<{
    id: string;
    kind: "fill-blank" | "listening" | "dialogue-reply";
    badge: string;
    prompt: string;
    chinese?: string;
    sentenceBefore?: string;
    sentenceAfter?: string;
    englishHint?: string;
    audioText?: string;
    speakerLine?: string;
    options: Array<{ text: string; explanation: string }>;
    answer: number;
  }>;
  writing?: {
    prompt: string;
    expectation: string;
    source?: string;
    timeLimits?: { readingSeconds: number; writingSeconds: number };
    model: string;
    checklist: string[];
  };
  phrases?: Array<{
    hanzi?: string;
    chinese?: string;
    pinyin: string;
    english?: string;
    meaning?: string;
    note?: string;
    context?: string;
  }>;
  steps: LessonStep[];
  questions: Array<{
    id?: string;
    prompt: string;
    chinese?: string;
    options: Array<{ text: string; explanation: string }>;
    answer: number;
  }>;
};

export type MobileLessonResponse = {
  nextLessonSlug?: string | null;
  unitCheckpoint?: { slug: string; unitNumber: number } | null;
  vocabularyDeckReady?: boolean;
  hasCharacterLabSet?: boolean;
  characterDrills?: LessonCharacterDrills;
  lesson: MobileLesson;
  completedSteps: string[];
  savedWords: Array<{ hanzi: string; pinyin: string; meaning: string }>;
  previewMode: boolean;
};

export type MobileVocabularyItem = {
  id: string;
  hskLevel: number;
  hanzi: string;
  pinyin: string;
  english: string;
  partOfSpeech: string | null;
  exampleHanzi: string | null;
  examplePinyin: string | null;
  exampleEnglish: string | null;
  audioUrl: string | null;
  trackId: string | null;
  lessonNumber: number | null;
  lessonSlug: string | null;
  lessonTitle: string | null;
  progress: {
    masteryLevel: number;
    correctCount: number;
    incorrectCount: number;
    nextReviewAt: string | null;
  } | null;
};

export type MobileVocabularyResponse = {
  items: MobileVocabularyItem[];
  savedWords: Array<{ hanzi: string; pinyin: string; meaning: string }>;
  previewMode: boolean;
};

export type MobileExamSummary = {
  id: string;
  title: string;
  slug: string;
  price: number;
  duration: number;
  questionCount: number;
  hskLevel: number | null;
  examType: string;
  subjects: string[];
  allowPinyinToggle?: boolean;
  paper?: {
    edition: string | null;
    scope: string;
    listeningCount: number;
    readingCount: number;
    writingCount: number;
  } | null;
};

export type MobileExamsResponse = {
  categories: Array<{
    id: string;
    name: string;
    slug: string;
    description: string;
    hskLevel?: number | null;
    exams: MobileExamSummary[];
  }>;
  progressByExamId?: Record<string, {status:"completed";attemptId:string;score:number}|{status:"active"|"expired";attemptId:string}>;
  activeAttemptsByExamId: Record<string, { attemptId: string; expiresAt: string }>;
  previewMode: boolean;
};

export type MobileExamDetailResponse = {
  exam: MobileExamSummary & { category: { name: string; slug: string } };
  listening: {
    audioUrl: string;
    listeningSeconds: number;
    transferSeconds?: number;
    readingSeconds?: number;
    writingSeconds?: number;
  } | null;
  hasPreviousAttempt?: boolean;
  activeAttempt: { attemptId: string; expiresAt: string } | null;
  previewMode: boolean;
};

export type MobileAttemptResponse = {
  attemptId: string;
  serverNow: number;
  status: "IN_PROGRESS" | "SUBMITTED" | "AUTO_SUBMITTED";
  exam: {
    id: string;
    slug: string;
    title: string;
    allowPinyinToggle: boolean;
    hskLevel: number | null;
  };
  startedAt: string;
  expiresAt: string;
  durationSeconds: number;
  progressRevision: number;
  currentQuestionIndex: number;
  reviewQuestionIds: number[];
  selectedAnswers: Record<number, number | string>;
  paper: {
    audioUrl: string;
    listeningSeconds: number;
    transferSeconds: number;
    readingSeconds: number;
    writingSeconds?: number;
  } | null;
  paperPhases?: Array<{ name: string; endsAt: number; editable: string[] }> | null;
  questions: Array<{
    id: number;
    section: "LISTENING" | "READING" | "WRITING" | "VOCABULARY" | "GRAMMAR";
    question: string;
    pinyin: string | null;
    audioUrl: string | null;
    options: string[];
    presentation?: {
      part?: string;
      responseMode?: string;
      imageUrl?: string;
      imageUrls?: string[];
      exampleImages?: string[];
      optionImages?: string[];
      optionPinyin?: string[];
      body?: Array<{ text: string; pinyin?: string }>;
      statement?: Array<{ text: string; pinyin?: string }>;
      optionRuby?: Array<Array<{ text: string; pinyin?: string }>>;
    } | null;
  }>;
};

type QuizCheckpoint = {
  id: string;
  slug: string;
  title: string;
  description: string;
  unitNumber: number;
  lessonRange: string;
  duration: number;
  questionCount: number;
  subjects: string[];
};

export type MobileQuizzesResponse = {
  checkpoints: Array<QuizCheckpoint & { hskLevel: number }>;
  // Older servers only publish HSK checkpoints. Missing does not mean HSK 1.
  elementaryCheckpoints?: Array<QuizCheckpoint & { trackId?: "elementary-1" }>;
  skillDrills: Array<{
    id: string;
    slug: string;
    title: string;
    examType: string;
    categoryName: string;
    duration: number;
    questionCount: number;
    isFree: boolean;
  }>;
  previewMode: boolean;
};

export type MobilePlacementResponse = {
  threshold?: number;
  stages: Array<{
    trackId: string;
    items: Array<{
      slug: string;
      lessonTitle: string;
      prompt: string;
      sentence: string;
      choices: Array<{ text: string; pinyin?: string; correct: boolean; explanation: string }>;
    }>;
  }>;
};

export type MobileQuickReviewResponse = {
  lessonSlug: string | null;
  lessonTitle?: string;
  items: Array<{
    id: string;
    kind: string;
    prompt: string;
    sentence?: string;
    pinyin?: string;
    choices: string[];
    answer: number;
    explanation: string;
    dueAt?: string;
  }>;
};

export type MobileRevisionResponse = {
  series: Array<{
    id: string;
    title: string;
    chineseTitle: string;
    description: string;
    tracks: Array<{
      id: string;
      title: string;
      chineseTitle: string;
      subtitle: string;
      lessons: Array<{
        slug: string;
        number: number;
        unitNumber: number;
        title: string;
        chinese: string;
        pinyin: string;
        wordCount: number;
      }>;
    }>;
  }>;
};

export type ListeningCoverage = {
  playedRatio: number;
  normalRatio: number;
  skippedAudio: boolean;
  repeated: boolean;
  assistedBeforeCheck: boolean;
  checkStarted: boolean;
};

export type ListeningAssistance = {
  slowModeUsed: boolean;
  maxTranscriptLayer: number;
  replayEvents: string[];
  correctedQuestions: number[];
};

export type ListeningSpeaking = { shadowedLines: number[]; recordedLines: number[]; peekedLines: number[]; completedRoles: string[] };

export type ListeningWord = { hanzi: string; pinyin: string; meaning: string };

export type MobileListeningResponse = {
  episodes: Array<{
    id: string;
    trackId: string;
    contentVersion: string;
    title: string;
    chineseTitle?: string;
    setting?: string;
    audioUrl?: string;
    prerequisite?: string;
    imageUrl?: string;
    imagePosition?: string;
    lessonLabel?: string;
    preListen?: Array<{ chinese: string; pinyin: string; english: string }>;
    intentCues?: string[];
    speakingChallenge?: { cue: number; example: number; task: string } | null;
    transcript?: Array<{ speaker?: string; zh: string; pinyin?: string; en?: string; audioUrl?: string; ruby?: Array<{ char: string; pinyin: string | null; tone: number | null }>; tokens?: Array<{ text: string; word?: ListeningWord }> }>;
    questions: Array<{
      prompt: string;
      options: string[];
      answer: number;
      line?: number;
      cue?: string;
    }>;
  }>;
  attempts: Array<{
    id: string;
    episodeId: string;
    updatedAt?: string;
    measurementVersion?: number | null;
    independentScore?: number | null;
    listeningMeta?: ListeningCoverage | null;
    assistanceMeta?: ListeningAssistance | null;
    speakingMeta?: ListeningSpeaking | null;
    contentVersion: string;
    firstAnswers: number[];
    nextQuestion: number;
    correctCount: number;
    questionCount: number;
    completedAt: string | null;
  }>;
  previewMode: boolean;
};

type MobileCharacterExample = { hanzi: string; meaning: string; pinyin: string; supplemental?: boolean };

export type MobileCharactersResponse = {
  examples?: Partial<Record<number, Record<string, MobileCharacterExample>>>;
  catalogue: Array<{
    id: string;
    hanzi: string;
    pinyin: string;
    meaning: string;
    strokeDataUrl: string;
    strokeCount: number;
    radical?: string;
    vocabularyExample?: MobileCharacterExample;
    lessonSenses?: Record<string, { pinyin: string; meaning: string; cardExample: MobileCharacterExample | null }>;
    lessons: Array<{ level: number; slug: string; number: number; title: string }>;
  }>;
  levelOrder: Record<number, string[]>;
  syllabusOrder?: Record<number, string[]>;
};

export type MobileStudyNotesResponse = {
  notes: Array<{
    id: string;
    title: string;
    content: string;
    lessonSlug: string | null;
    revision: number;
    createdAt: string;
    updatedAt: string;
  }>;
};

export type MobileProfileResponse = {
  summary?: {
    progress: {completedLessons:number; totalLessons:number; completedSteps:number; tracks:Array<{
      id:string; title:string; completedLessons:number; totalLessons:number; completedSteps:number; totalSteps:number;
      resumeLesson:{slug:string;title:string}|null; inProgress:boolean;
    }>};
    practised:number; due:number; quizzes:number; completedEpisodes:number; totalEpisodes:number;
    latestListening:{kind:string; correctCount:number;questionCount:number}|null;
    speaking:{recorded:number;roles:number}|null;
  }|null;
  user: {
    id: string;
    email: string | null;
    firstName: string | null;
    lastName: string | null;
  } | null;
  fullAccess: boolean;
  metrics: {
    completedExams: number;
    averageScore: number | null;
    bestScore: number | null;
    activeAttempts: number;
    masteredWords: number;
    notesCount: number;
  };
  learningGoal: { trackId: string; targetDate: string | null } | null;
  resumeAttempt: {
    id: string;
    examSlug: string;
    examTitle: string;
    expiresAt: string;
  } | null;
  nextExam: {
    id: string;
    title: string;
    slug: string;
    hskLevel: number | null;
  } | null;
  learningPath?: Array<{ level: number; total: number; completed: number; nextSlug: string | null }>;
  recentAttempts: Array<{
    id: string;
    status: string;
    score: number;
    submittedAt: string | null;
    updatedAt: string;
    exam: { title: string; slug: string; hskLevel: number | null };
  }>;
};
