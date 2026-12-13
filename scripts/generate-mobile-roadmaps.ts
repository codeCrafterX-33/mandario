// From the repository root: node --import tsx scripts/generate-mobile-roadmaps.ts
// Keep the native preview compatible with existing API releases without
// shipping entire textbook content, drills or answer keys in the app bundle.
import { readFileSync, writeFileSync } from "node:fs";
import { courseTrackList } from "../lib/chinese-course";
import { mobileRoadmap } from "../lib/mobile-course-roadmap";

const metadata = Object.fromEntries(courseTrackList.map(track => [track.id, mobileRoadmap(track)]));
const file = "mobile/src/features/learn/courseRoadmaps.generated.json";
const expected = JSON.stringify(metadata) + "\n";
if (process.argv.includes("--check")) {
  if (readFileSync(file, "utf8") !== expected) {
    throw new Error("Mobile syllabus is stale. Run node --import tsx scripts/generate-mobile-roadmaps.ts");
  }
} else {
  writeFileSync(file, expected);
}
