import { readFileSync, writeFileSync, renameSync, readdirSync } from "node:fs";
import { mapStoredQuestions, type StoredQuestion } from "../lib/exam-questions";
import { answerReviewSignature } from "../lib/answer-review-signature";

const file = new URL('../content/hsk-answer-review.json', import.meta.url);
const reviews = JSON.parse(readFileSync(file, 'utf8'));
for (const folder of readdirSync(new URL('../content/exams/', import.meta.url), { withFileTypes: true }).filter(entry => entry.isDirectory())) {
  const paper = JSON.parse(readFileSync(new URL(`../content/exams/${folder.name}/paper.json`, import.meta.url), 'utf8'));
  if (!/^hsk-[1-6]-/.test(paper.slug)) continue;
  const stored: StoredQuestion[] = paper.questions.map((q: { options: string[] }) => ({ ...q,
    pinyin: null, englishTranslation: null, audioUrl: null,
    ...Object.fromEntries('ABCDEF'.split('').map((letter, i) => [`option${letter}`, q.options[i] ?? ''])),
  }));
  for (const q of mapStoredQuestions(stored)) reviews[q.databaseId].signature = answerReviewSignature(q);
}
const temporary = new URL('../content/hsk-answer-review.json.tmp', import.meta.url);
writeFileSync(temporary, JSON.stringify(reviews, null, 2) + '\n');
renameSync(temporary, file);
