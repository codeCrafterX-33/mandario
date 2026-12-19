import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { miniCourses } from "../lib/mini-course-catalog";
import { miniCourseQuiz } from "../lib/mini-course-quiz";

test("each available course has 15 reviewable questions and four bundled listening prompts", () => {
  for (const course of miniCourses) {
    const quiz = miniCourseQuiz(course.id)!;
    assert.equal(quiz.questions.length, 15);
    assert.equal(quiz.questions.filter(q => q.audio).length, 4);
    for (const question of quiz.questions) {
      assert.equal(question.options.filter(o => o === question.answer).length, 1);
      assert.ok(course.chapters.some(ch => ch.id === question.chapter), question.chapter);
      if (question.audio) assert.ok(existsSync("public" + question.audio), question.audio);
    }
  }
});


test("all Hanzi options in chapter practice and final quizzes have English meanings", async () => {
  const { quizEnglish } = await import("../lib/mini-course-quiz-english");
  for (const course of miniCourses) {
    const questions = [...miniCourseQuiz(course.id)!.questions, ...course.chapters.flatMap(chapter => chapter.questions)];
    for (const question of questions) {
      for (const option of question.options) {
        if (/\p{Script=Han}/u.test(option)) assert.ok(quizEnglish(option)?.trim(), `${course.id}: ${option}`);
      }
    }
  }
});


test("terms in every chapter explanation have a meaning or a labelled example", async () => {
  const { quizEnglish } = await import("../lib/mini-course-quiz-english");
  for (const course of miniCourses) for (const chapter of course.chapters) {
    for (const word of chapter.guide.flatMap(line => line.match(/\p{Script=Han}+/gu) ?? [])) {
      assert.ok(quizEnglish(word) || chapter.examples.some(([, text]) => text === word), `${course.id}: ${word}`);
    }
  }
});

test("Chinese Without Translation picture prompts use bundled illustrations with descriptions", async () => {
  const { chineseWithoutTranslationCourse: course } = await import("../lib/mini-course-catalog");
  const { miniCoursePicture } = await import("../lib/mini-course-pictures");
  const quiz = miniCourseQuiz(course.id)!;
  const practicePictures = course.chapters.map(chapter => chapter.questions[0].picture);
  const quizPictures = quiz.questions.flatMap(question => question.picture ? [question.picture] : []);

  assert.equal(quizPictures.length, 11);
  assert.equal(new Set(practicePictures).size, course.chapters.length);
  for (const key of [...practicePictures, ...quizPictures]) {
    const picture = miniCoursePicture(key);
    assert.ok(picture?.alt.trim(), key);
    assert.ok(existsSync("public" + picture.src), picture.src);
  }
});

test("each Chinese Idioms story has a distinct bundled illustration and a recorded clue", async () => {
  const { chineseIdiomsCourse: course, chapterAudio } = await import("../lib/mini-course-catalog");
  const { miniCoursePicture } = await import("../lib/mini-course-pictures");
  assert.equal(new Set(course.chapters.map(chapter => chapter.picture)).size, course.chapters.length);
  for (const chapter of course.chapters) {
    const picture = miniCoursePicture(chapter.picture);
    assert.ok(picture?.alt.trim(), chapter.id);
    assert.ok(existsSync("public" + picture.src), picture.src);
    const clip = chapterAudio(course, chapter).practice;
    assert.ok(clip && existsSync("public" + clip), chapter.id);
  }
});
