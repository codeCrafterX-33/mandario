import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { courseTrackList } from "../lib/chinese-course";
import { mobileRoadmap } from "../lib/mobile-course-roadmap";
import { buildPublishedCourseCatalog, bundledCourseCatalog } from "../lib/published-course-catalog";

test("the native course shelf ships only current public roadmap metadata", () => {
  const snapshot = readFileSync("mobile/src/features/learn/courseRoadmaps.generated.json", "utf8");
  const courses = Object.fromEntries(courseTrackList.map(track => [track.id, mobileRoadmap(track)]));
  assert.equal(snapshot, JSON.stringify(courses) + "\n", "Run node --import tsx scripts/generate-mobile-roadmaps.ts");
  for (const course of Object.values(courses)) {
    for (const lesson of Object.values(course.lessons)) {
      assert.deepEqual(Object.keys(lesson).sort(), ["goals", "grammarFocus", "questionCount", "stepIds"]);
    }
    for (const milestone of Object.values(course.milestones)) {
      assert.ok(Object.keys(milestone).every(key => ["title", "summary", "hskLinkLabel", "hskHref"].includes(key)));
    }
  }
});

test("withdrawals only require a changed edition and never re-introduce removed lesson metadata", () => {
  const removed = bundledCourseCatalog.tracks["hsk-1"].lessons[1];
  const { trackList, tracks } = buildPublishedCourseCatalog([], [removed.slug]);
  assert.deepEqual(trackList.filter(track => track !== bundledCourseCatalog.tracks[track.id]).map(track => track.id), ["hsk-1"]);
  const published = mobileRoadmap(tracks["hsk-1"]);
  assert.equal(published.lessons[removed.slug], undefined);
  assert.equal(Object.keys(published.lessons).length, tracks["hsk-1"].lessons.length);
  assert.equal(published.syllabusEyebrow, `${tracks["hsk-1"].lessons.length}-LESSON SYLLABUS`);
});
