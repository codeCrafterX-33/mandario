import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { categoryNames, courseMastery, miniCourseCategories, miniCourses, miniCourseShelf } from "../lib/mini-course-catalog";

test("all 22 roadmap titles appear once and every available course is reachable", () => {
  const plan = readFileSync("docs/mini-courses/PLAN.md", "utf8");
  assert.equal(categoryNames.length, 5);
  const names = categoryNames.flatMap(name => {
    const titles = miniCourseCategories[name];
    assert.ok(plan.includes(`| ${name} | ${titles.join(", ")} |`));
    return titles;
  });
  assert.equal(names.length, 22);
  assert.equal(new Set(names).size, names.length);
  assert.equal(miniCourses.length, names.length);
  assert.equal(new Set(miniCourses.map(course => course.id)).size, names.length);
  assert.deepEqual(new Set(miniCourses.map(course => course.title)), new Set(names));
  for (const { id } of miniCourses) {
    assert.ok(existsSync(`app/learn/mini-courses/${id}/page.tsx`), `Missing web route for ${id}`);
    assert.ok(existsSync(`mobile/app/learn/mini-courses/${id}.tsx`), `Missing app route for ${id}`);
  }
});

test("only complete saved chapter sets confer a single account-specific mastery stamp", () => {
  assert.equal(courseMastery([], []).mastered, false);
  const progress: Record<string, string[]> = {};
  for (const course of miniCourses) {
    const ids = course.chapters.map(ch => ch.id);
    const saved = [ids[0], "retired", ...ids.slice(0,-1)];
    assert.equal(courseMastery(ids, saved).mastered, false);
    progress["mini-courses/" + course.id] = [...saved, ...ids, ...ids, "final-quiz"];
  }
  assert.equal(miniCourseShelf("Foundations", { "mini-courses/chinese-numbers": miniCourses[0].chapters.map(ch => ch.id) }).masteredCount, 0);
  const shelf = miniCourseShelf("Foundations", progress);
  assert.equal(shelf.masteredCount, miniCourses.length);
  assert.ok(shelf.available.every(item => item.mastered && item.stamps.length === item.course.chapters.length));
  assert.equal(miniCourseShelf("Foundations", {}).masteredCount, 0);
});
