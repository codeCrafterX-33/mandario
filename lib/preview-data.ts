import { ExamType } from "@/generated/prisma/enums";
import type { VocabEntry } from "@/components/vocabulary/VocabularyStudio";
import { getHskCheckpointCategory, hskUnitCheckpoints, type HskUnitCheckpoint } from "@/lib/hsk-unit-checkpoints";

export const previewCategories = [
  {
    id: "cat-free",
    name: "Free Practice & Diagnostics",
    slug: "free-practice",
    description: "Free timed HSK mock exams and skill drills to benchmark your Mandarin level.",
    exams: [
      {
        id: "exam-hsk1-free",
        title: "Free HSK 1 Full Mock Exam",
        slug: "free-hsk-1-mock",
        price: 0,
        duration: 35,
        questionCount: 5,
        hskLevel: 1,
        examType: ExamType.HSK_MOCK,
        subjects: ["Listening", "Reading", "Vocabulary"],
      },
    ],
  },
  {
    id: "cat-hsk1-2",
    name: "HSK 1–2 Foundations",
    slug: "hsk-1-2",
    description: "Beginner HSK mock exams and drills covering everyday Mandarin, tones, and core 300 words.",
    exams: [
      {
        id: "exam-hsk1-listening",
        title: "HSK 1 Listening Drill",
        slug: "hsk-1-listening-drill",
        price: 0,
        duration: 20,
        questionCount: 3,
        hskLevel: 1,
        examType: ExamType.LISTENING_QUIZ,
        subjects: ["Listening", "Daily Conversation"],
      },
      {
        id: "exam-hsk2-reading",
        title: "HSK 2 Reading & Grammar Quiz",
        slug: "hsk-2-reading-grammar-quiz",
        price: 19,
        duration: 25,
        questionCount: 3,
        hskLevel: 2,
        examType: ExamType.READING_QUIZ,
        subjects: ["Reading", "Grammar", "Particles"],
      },
    ],
  },
  {
    id: "cat-hsk3-4",
    name: "HSK 3–4 Intermediate",
    slug: "hsk-3-4",
    description: "Intermediate HSK simulations for conversational fluency, grammar structures, and 1,200+ words.",
    exams: [
      {
        id: "exam-hsk3-mock",
        title: "HSK 3 Comprehensive Mock Exam",
        slug: "hsk-3-comprehensive-mock",
        price: 29,
        duration: 90,
        questionCount: 3,
        hskLevel: 3,
        examType: ExamType.HSK_MOCK,
        subjects: ["Listening", "Reading", "Grammar", "Vocabulary"],
      },
    ],
  },
];

export function previewCheckpointExam(cp: HskUnitCheckpoint) {
  const { name, slug } = getHskCheckpointCategory(cp.hskLevel);
  return {
    id: cp.slug, slug: cp.slug, title: cp.title, price: cp.price,
    hskLevel: cp.hskLevel, duration: cp.duration, questionCount: cp.questions.length,
    examType: cp.examType, allowPinyinToggle: cp.allowPinyinToggle, subjects: cp.subjects,
    category: { name, slug },
  };
}

export const previewQuizzes = [
  ...hskUnitCheckpoints.map(previewCheckpointExam),
  {
    id: "exam-hsk1-listening",
    title: "HSK 1 Listening Drill",
    slug: "hsk-1-listening-drill",
    price: 0,
    duration: 20,
    questionCount: 3,
    examType: ExamType.LISTENING_QUIZ,
    category: { name: "HSK 1–2 Foundations" },
  },
  {
    id: "exam-hsk2-reading",
    title: "HSK 2 Reading & Grammar Quiz",
    slug: "hsk-2-reading-grammar-quiz",
    price: 19,
    duration: 25,
    questionCount: 3,
    examType: ExamType.READING_QUIZ,
    category: { name: "HSK 1–2 Foundations" },
  },
];

export const previewVocabulary: VocabEntry[] = [
  { id: "v1", hskLevel: 1, hanzi: "你好", pinyin: "nǐ hǎo", english: "hello", partOfSpeech: "expression", exampleHanzi: "你好，很高兴认识你。", examplePinyin: "Nǐ hǎo, hěn gāoxìng rènshi nǐ.", exampleEnglish: "Hello, nice to meet you.", audioUrl: null },
  { id: "v2", hskLevel: 1, hanzi: "谢谢", pinyin: "xièxie", english: "thank you", partOfSpeech: "verb", exampleHanzi: "谢谢你的帮助！", examplePinyin: "Xièxie nǐ de bāngzhù!", exampleEnglish: "Thank you for your help!", audioUrl: null },
  { id: "v3", hskLevel: 1, hanzi: "学习", pinyin: "xuéxí", english: "to study; to learn", partOfSpeech: "verb", exampleHanzi: "我在学习汉语。", examplePinyin: "Wǒ zài xuéxí Hànyǔ.", exampleEnglish: "I am studying Chinese.", audioUrl: null },
  { id: "v4", hskLevel: 1, hanzi: "朋友", pinyin: "péngyou", english: "friend", partOfSpeech: "noun", exampleHanzi: "他是我的好朋友。", examplePinyin: "Tā shì wǒ de hǎo péngyou.", exampleEnglish: "He is my good friend.", audioUrl: null },
  { id: "v5", hskLevel: 2, hanzi: "准备", pinyin: "zhǔnbèi", english: "to prepare; to intend", partOfSpeech: "verb", exampleHanzi: "我正在准备HSK考试。", examplePinyin: "Wǒ zhèngzài zhǔnbèi HSK kǎoshì.", exampleEnglish: "I am preparing for the HSK exam.", audioUrl: null },
  { id: "v6", hskLevel: 2, hanzi: "虽然", pinyin: "suīrán", english: "although", partOfSpeech: "conjunction", exampleHanzi: "虽然下雨了，但是他还是去了。", examplePinyin: "Suīrán xiàyǔ le, dànshì tā háishi qù le.", exampleEnglish: "Although it rained, he still went.", audioUrl: null },
  { id: "v7", hskLevel: 3, hanzi: "坚持", pinyin: "jiānchí", english: "to persist; to persevere", partOfSpeech: "verb", exampleHanzi: "学语言最重要的是每天坚持。", examplePinyin: "Xué yǔyán zuì zhòngyào de shì měitiān jiānchí.", exampleEnglish: "The most important thing in learning a language is persisting every day.", audioUrl: null },
  { id: "v8", hskLevel: 3, hanzi: "提高", pinyin: "tígāo", english: "to improve; to raise", partOfSpeech: "verb", exampleHanzi: "多听录音能提高你的听力水平。", examplePinyin: "Duō tīng lùyīn néng tígāo nǐ de tīnglì shuǐpíng.", exampleEnglish: "Listening to recordings more can improve your listening level.", audioUrl: null },
];
