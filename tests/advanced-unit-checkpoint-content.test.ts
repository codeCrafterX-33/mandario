import { isPublishedCourseAudio } from "./course-audio-assertions";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

type CourseLesson = { slug: string; number: number; unitNumber: number } & Record<string, unknown>;
type Choice = "A" | "B" | "C" | "D";
type Skill = "LISTENING" | "READING" | "VOCABULARY" | "GRAMMAR";
type AuthoredItem = {
  section: Skill;
  sourceLessonSlug: string;
  questionText: string;
  pinyin: string;
  englishTranslation: string;
  explanation: string;
  audioText?: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: Choice;
};
type Checkpoint = {
  slug: string;
  hskLevel: number;
  unitNumber: number;
  lessonRange: string;
  endLessonNumber: number;
  categorySlug: string;
  examType: string;
  questions: AuthoredItem[];
};

const read = <T>(url: URL): T => JSON.parse(readFileSync(url, "utf8")) as T;
const skills: Skill[] = ["GRAMMAR", "LISTENING", "READING", "VOCABULARY"];
const choices: Choice[] = ["A", "B", "C", "D"];
const normalized = (text: string) => text.normalize("NFKC").trim().replace(/\s+/g, " ");
function stringsIn(value: unknown): string[] {
  if (typeof value === "string") return [value.trim()];
  if (value && typeof value === "object") return Object.values(value).flatMap(stringsIn);
  return [];
}

for (const [level, expectedUnits, category] of [
  [4, 5, "hsk-3-4"], [5, 9, "hsk-5-6"], [6, 10, "hsk-5-6"],
] as const) {
  test(`HSK ${level} checkpoints cover real units and use available listening audio`, () => {
    const course = new URL(`../content/course/hsk-${level}/`, import.meta.url);
    const lessonsDir = new URL("lessons/", course);
    const lessons = readdirSync(lessonsDir).filter(name => name.endsWith(".json"))
      .map(name => read<CourseLesson>(new URL(name, lessonsDir)))
      .sort((a, b) => a.number - b.number);
    const units = [...new Set(lessons.map(lesson => lesson.unitNumber))];
    const checkpoints = read<Checkpoint[]>(new URL("unit-checkpoints.json", course));
    const audio = read<Record<string, string>>(new URL("audio-manifest.json", course));
    const lessonBySlug = new Map(lessons.map(lesson => [lesson.slug, lesson]));
    const fingerprints = new Set<string>();

    assert.equal(units.length, expectedUnits);
    assert.deepEqual(checkpoints.map(checkpoint => checkpoint.unitNumber), units);

    for (const checkpoint of checkpoints) {
      const { slug, unitNumber, questions } = checkpoint;
      const unit = lessons.filter(lesson => lesson.unitNumber === unitNumber);
      const start = unit[0].number;
      const end = unit.at(-1)!.number;
      assert.equal(slug, `hsk-${level}-unit-${unitNumber}-checkpoint`);
      assert.equal(checkpoint.hskLevel, level, slug);
      assert.equal(checkpoint.categorySlug, category, slug);
      assert.equal(checkpoint.examType, "READING_QUIZ", slug);
      assert.equal(checkpoint.endLessonNumber, end, slug);
      assert.equal(checkpoint.lessonRange, `Lessons ${start}–${end}`, slug);
      assert.equal(questions.length, 12, slug);
      assert.deepEqual([...new Set(questions.map(item => item.section))].sort(), skills, slug);
      assert.deepEqual([...new Set(questions.map(item => item.sourceLessonSlug))].sort(), unit.map(lesson => lesson.slug).sort(),
        `${slug} should cover every lesson in its unit`);

      for (const [index, item] of questions.entries()) {
        const label = `${slug} question ${index + 1}`;
        const source = lessonBySlug.get(item.sourceLessonSlug);
        assert.ok(source && source.unitNumber === unitNumber, `${label} needs a source lesson within its unit`);
        assert.match(item.questionText, /\p{Script=Han}/u, `${label} needs a Mandarin prompt or passage`);
        for (const field of ["pinyin", "englishTranslation", "explanation"] as const) {
          assert.ok(item[field]?.trim(), `${label} is missing ${field}`);
        }
        assert.ok(choices.includes(item.correctAnswer), `${label} has no valid answer key`);
        const responses = choices.map(choice => normalized(item[`option${choice}`]));
        assert.ok(responses.every(Boolean), `${label} has an empty option`);
        assert.equal(new Set(responses).size, choices.length, `${label} contains repeated options`);
        if (item.section === "LISTENING") {
          const line = item.audioText?.trim();
          assert.ok(line, `${label} has no recording`);
          assert.ok(isPublishedCourseAudio(audio[`female:${line}`] ?? audio[line], `hsk-${level}`), `${label} is missing its recording from its own level`);
          assert.ok(stringsIn(source).includes(line), `${label} recording is not from its referenced lesson`);
        }
        const fingerprint = JSON.stringify([normalized(item.questionText), item.audioText?.trim(), [...responses].sort()]);
        assert.equal(fingerprints.has(fingerprint), false, `${label} duplicates an existing checkpoint question`);
        fingerprints.add(fingerprint);
      }
      assert.deepEqual([...new Set(questions.map(item => item.correctAnswer))].sort(), choices, `${slug} answer positions are not varied`);
    }
  });
}
