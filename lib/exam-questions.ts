import { nativePaperPresentation } from "@/lib/native-paper-presentation";
import { nativeHsk2ListeningChoices } from "@/lib/hsk2-native-listening-choices";
import { focusedQuestionMedia } from "@/lib/hsk-question-media";
import { h21004ReadingPresentation } from "@/lib/h21004-reading";
import { h21004ListeningOptions } from "@/lib/h21004-listening-options";
import { canEditPaperSection, parseQuestionPresentation, type PaperConfig, type QuestionPresentation } from "@/lib/hsk-paper";
import { AnswerOption, QuestionSection } from "@/generated/prisma/enums";

export type StoredQuestion = {
  id: string;
  section: QuestionSection;
  questionText: string;
  pinyin: string | null;
  englishTranslation: string | null;
  audioUrl: string | null;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  optionE: string;
  optionF?: string;
  presentation?: unknown;
  correctAnswer: AnswerOption;
  explanation: string;
};

export type ExamQuestion = {
  id: number;
  databaseId: string;
  section: QuestionSection;
  question: string;
  pinyin: string | null;
  englishTranslation: string | null;
  audioUrl: string | null;
  options: string[];
  presentation?: QuestionPresentation | null;
  correctAnswer: number;
  explanation: string;
};

export function learnerExamQuestion({ id, section, question, pinyin, audioUrl, options, presentation }: Pick<ExamQuestion,
  "id" | "section" | "question" | "pinyin" | "audioUrl" | "options" | "presentation"
>) {
  return { id, section, question, pinyin, audioUrl, presentation, options: presentation?.responseMode ? [] : options };
}

const answerIndexes: Record<AnswerOption, number> = {
  [AnswerOption.A]: 0,
  [AnswerOption.B]: 1,
  [AnswerOption.C]: 2,
  [AnswerOption.D]: 3,
  [AnswerOption.E]: 4,
  [AnswerOption.F]: 5,
};

export const storedQuestionSelect = {
  id: true,
  section: true,
  questionText: true,
  pinyin: true,
  englishTranslation: true,
  audioUrl: true,
  optionA: true,
  optionB: true,
  optionC: true,
  optionD: true,
  optionE: true,
  optionF: true,
  presentation: true,
  correctAnswer: true,
  explanation: true,
} as const;

export function mapStoredQuestions(questions: StoredQuestion[]): ExamQuestion[] {
  const ordered = questions.every(q => parseQuestionPresentation(q.presentation))
    ? [...questions].sort((a, b) => parseQuestionPresentation(a.presentation)!.number - parseQuestionPresentation(b.presentation)!.number) : questions;
  return ordered.map((question, index) => {
    const storedOptions = [
      question.optionA,
      question.optionB,
      question.optionC,
      question.optionD,
      question.optionE,
      question.optionF ?? "",
    ];
    const correctOption = storedOptions[answerIndexes[question.correctAnswer]];
    let options = storedOptions.filter((option) => option.trim().length > 0);
    const correctAnswer = correctOption.trim().length > 0
      ? storedOptions.slice(0, answerIndexes[question.correctAnswer]).filter(option => option.trim().length > 0).length
      : -1;

    if (correctAnswer === -1) {
      throw new Error(`Question ${question.id} has an empty correct answer.`);
    }

    const originalPresentation = parseQuestionPresentation(question.presentation);
    let presentation = focusedQuestionMedia(question.id, originalPresentation);
    const textChoices = nativeHsk2ListeningChoices(question.id, question.questionText, options, originalPresentation);
    if (textChoices && presentation) {
      options = textChoices.options;
      const rest = { ...presentation };
      delete rest.imageUrl;
      delete rest.imageUrls;
      delete rest.optionImages;
      presentation = { ...rest, optionPinyin: textChoices.pinyin };
    }
    // Legacy HSK 3 matching banks were imported with an extra letter. Only
    // trim placeholder letter choices when the audited presentation specifies
    // the source bank size and the correct-answer position remains unchanged.
    const choiceCount = presentation?.choiceCount;
    if (choiceCount && choiceCount < options.length && correctAnswer < choiceCount &&
        options.every((option, i) => option === String.fromCharCode(65 + i))) {
      options = options.slice(0, choiceCount);
    }
    const sourceNumber = /^h21004-q(2[1-9]|3[0-5])$/.exec(question.id);
    const nativeOptions = sourceNumber ? h21004ListeningOptions[Number(sourceNumber[1])] : undefined;
    // Enrich old immutable snapshots as well as newly read rows, without changing answer indices.
    if (presentation && nativeOptions && nativeOptions.length === options.length && nativeOptions.every(([hanzi], i) => options[i] === hanzi)) {
      const rest = { ...presentation };
      delete rest.imageUrl;
      presentation = { ...rest, optionPinyin: nativeOptions.map(([, pinyin]) => pinyin) };
    }

    const readingNumber = /^h21004-q(3[6-9]|[45][0-9]|60)$/.exec(question.id);
    // Legacy snapshots keep their stored answer data; upgrade only their original PDF-text presentation.
    if (presentation && !presentation.body && readingNumber && presentation.imageUrl === `/api/exam-media/hsk-2-h21004/q${Number(readingNumber[1])}.webp`) {
      const native = h21004ReadingPresentation(Number(readingNumber[1]));
      if (native) {
        const rest = { ...presentation };
        delete rest.imageUrl;
        presentation = { ...rest, ...native };
      }
    }

    return nativePaperPresentation({
      id: index + 1,
      databaseId: question.id,
      section: question.section,
      question: question.questionText,
      pinyin: question.pinyin,
      englishTranslation: question.englishTranslation,
      audioUrl: question.audioUrl,
      options,
      correctAnswer,
      explanation: question.explanation,
      presentation,
    });
  });
}

/** Enforce section locks against the server clock before scoring either client's sheet. */
export function validateExamAnswers(answers: Record<number, number | string>, previous: Record<number, number | string>,
  questions: ExamQuestion[], paper: PaperConfig | null, startedAt: Date, now: Date) {
  const rejected: number[] = [];
  for (const question of questions) {
    const id = question.id;
    if (paper && !canEditPaperSection(question.section, paper, startedAt.getTime(), now.getTime())) {
      if (answers[id] !== previous[id]) rejected.push(id);
      if (previous[id] === undefined) delete answers[id];
      else answers[id] = previous[id];
    }
    const answer = answers[id];
    if (answer === undefined) continue;
    const valid = question.presentation?.responseMode
      ? typeof answer === "string"
      : typeof answer === "number" && answer < question.options.length;
    if (!valid) delete answers[id];
  }
  return rejected;
}
