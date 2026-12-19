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
