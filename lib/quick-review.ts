import { findChineseLesson } from './chinese-course';
import { grammarPractice } from './course-practice';
import { hskTrackIds, isCourseTrackId, type ChineseLesson } from './chinese-course-types';
import { buildVocabularyQuizOptions } from './vocabulary-quiz';

export function quickReviewTracks(track: unknown) {
  return isCourseTrackId(track) ? [track] : track === 'hsk' ? [...hskTrackIds] : undefined;
}

export type DueReviewWord = {
  id: string; hanzi: string; pinyin?: string; english: string; hskLevel: number; dueAt: string;
};

export type QuickReviewItem = {
  id: string; kind: string; prompt: string; sentence?: string; pinyin?: string;
  choices: string[]; answer: number; explanation: string; dueAt?: string;
};

export function recentReviewLesson(rows: { lessonSlug: string; completedSteps: string[] }[], findLesson = findChineseLesson) {
  let lastVisited: ChineseLesson | undefined;
  for (const row of rows) {
    const lesson = findLesson(row.lessonSlug);
    if (!lesson) continue;
    lastVisited ??= lesson;
    if (lesson.steps.some(step => ['grammar', 'pattern', 'exercises'].includes(step.kind) && row.completedSteps.includes(step.id))) return lesson;
  }
  return lastVisited;
}

export function quickReviewItems(lesson: ChineseLesson, due: DueReviewWord[], day: number) {
  const level = Number(lesson.trackId?.slice(-1)) || 1;
  const pool = lesson.words.map(word => ({
    id: word.hanzi, hanzi: word.hanzi, pinyin: word.pinyin, hskLevel: level, english: word.meaning,
  }));
  const offset = day % pool.length;
  const words = due.length ? due.slice(0, 3) : [...pool.slice(offset), ...pool.slice(0, offset)].slice(0, 3);
  const items: QuickReviewItem[] = [];
  for (const word of words) {
    const { options, canScore } = buildVocabularyQuizOptions(word, pool, due, day);
    if (!canScore) continue;
    const dueAt = 'dueAt' in word ? word.dueAt as string : undefined;
    items.push({
      id: word.id, kind: dueAt ? 'Due vocabulary' : 'Lesson vocabulary', prompt: 'What does this word mean?',
      sentence: word.hanzi, pinyin: word.pinyin, choices: options, answer: options.indexOf(word.english),
      explanation: `${word.hanzi} · ${word.english}`, dueAt,
    });
  }
  const grammar = grammarPractice(lesson, day);
  if (grammar) {
    const answer = grammar.choices.findIndex(option => option.correct);
    items.push({
      id: lesson.slug, kind: 'Grammar', prompt: grammar.prompt, sentence: grammar.sentence,
      choices: grammar.choices.map(option => option.text), answer, explanation: grammar.choices[answer].explanation,
    });
  }
  return items;
}
