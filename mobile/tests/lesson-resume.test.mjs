import test from "node:test";
import assert from "node:assert/strict";
import { homeStudyPath, readLessonResume, resumeActivity } from "../src/features/learn/lessonResume.ts";

test("lesson resume preserves a valid activity and ignores stale stamps", () => {
  const steps = ["tones", "words", "mission"];
  const stored = readLessonResume(JSON.stringify({ activity: "words", stamps: ["tones", "missing", "tones"] }), steps);
  assert.deepEqual(stored, { activity: "words", stamps: ["tones"] });
  assert.equal(resumeActivity(steps, stored.stamps, "mission", stored.activity), "mission");
  assert.equal(resumeActivity(steps, stored.stamps, "missing", stored.activity), "words");
  assert.equal(resumeActivity(steps, ["tones", "words"]), "mission");
  assert.deepEqual(readLessonResume("invalid-json", steps), { stamps: [] });
});

test("Home restores the last exercise without changing studio filters", () => {
  assert.equal(homeStudyPath("/learn/your-first-hello?activity=tones"), "/learn/your-first-hello?from=home");
  for (const path of ["/learn/hsk/listening?track=hsk-1&episode=2", "/vocabulary?due=1", undefined]) {
    assert.equal(homeStudyPath(path), path);
  }
});
