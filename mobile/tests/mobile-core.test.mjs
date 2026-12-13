import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const mobileRoot = path.resolve(import.meta.dirname, "..");

test("Mandario 1:1 design tokens match all three web palettes", () => {
  const tokensSource = readFileSync(
    path.join(mobileRoot, "src/theme/tokens.ts"),
    "utf8",
  );
  assert.match(tokensSource, /#faf7f2/);
  assert.match(tokensSource, /#18181b/);
  assert.match(tokensSource, /#c83e2b/);
  assert.match(tokensSource, /#24826b/);
  assert.match(tokensSource, /#120f0b/);
  assert.match(tokensSource, /#e9e6e1/);
  assert.match(tokensSource, /#e44747/);
});

test("app.json configures iOS, Android, and mandario scheme", () => {
  const appJson = JSON.parse(
    readFileSync(path.join(mobileRoot, "app.json"), "utf8"),
  );
  assert.equal(appJson.expo.scheme, "mandario");
  assert.equal(appJson.expo.ios.bundleIdentifier, "com.mandario.app");
  assert.equal(appJson.expo.android.package, "com.mandario.app");
});

test("The original native Expo Router screens exist", () => {
  const expectedScreens = [
    "app/_layout.tsx",
    "app/(tabs)/_layout.tsx",
    "app/(tabs)/index.tsx",
    "app/(tabs)/learn.tsx",
    "app/(tabs)/vocabulary.tsx",
    "app/(tabs)/exams.tsx",
    "app/(tabs)/profile.tsx",
    "app/(auth)/sign-in.tsx",
    "app/(auth)/sign-up.tsx",
    "app/learn/[slug].tsx",
    "app/learn/placement.tsx",
    "app/learn/quick-review.tsx",
    "app/learn/listening.tsx",
    "app/learn/characters.tsx",
    "app/learn/revision/index.tsx",
    "app/learn/revision/[slug].tsx",
    "app/vocabulary/word-bank.tsx",
    "app/vocabulary/progress.tsx",
    "app/quizzes/index.tsx",
    "app/exam/[slug]/index.tsx",
    "app/exam/[slug]/attempt.tsx",
    "app/results/[attemptId].tsx",
    "app/profile/notes/index.tsx",
    "app/profile/goal.tsx",
    "app/profile/review.tsx",
    "app/membership.tsx",
    "src/features/learn/BookShelfHero.tsx",
    "src/features/learn/shelfMath.ts",
    "src/features/hsk/HskLevelArt.tsx",
    "src/features/hsk/HskLevelCard3D.tsx",
    "src/features/home/LithoMarquee.tsx",
    "src/features/home/LithoFloatingChars.tsx",
  ];
  for (const rel of expectedScreens) {
    assert.ok(existsSync(path.join(mobileRoot, rel)), `Missing screen: ${rel}`);
  }
});
