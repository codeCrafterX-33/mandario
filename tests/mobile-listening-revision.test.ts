import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import esmock from "esmock";
import { allCourseLessons } from "../lib/chinese-course";
import { listeningEpisodes } from "../lib/listening-curriculum";
import { speakingChallenge } from "../lib/speaking-challenge";

const file = (relativePath: string) => path.join(process.cwd(), relativePath);
const mobileApi = {
  requireMobileUserId: async () => "reader",
  mobileJson: (value: unknown) => Response.json(value),
  mobileErrorResponse: (error: unknown) => { throw error; },
};

test("mobile uses the same speaking prompts, cue lines and intent for every Listening Lab scene", async () => {
  const route = await esmock.strict(file("app/api/mobile/listening/route.ts"), {
    [file("lib/mobile-api.ts")]: mobileApi,
    [file("lib/prismadb.ts")]: { prismadb: { listeningAttempt: { findMany: async () => [] } } },
  });
  const { episodes } = await (await route.GET()).json();
  assert.equal(episodes.length, listeningEpisodes.length);
  for (const [index, episode] of listeningEpisodes.entries()) {
    const mobile = episodes[index];
    assert.equal(mobile.id, episode.id);
    assert.deepEqual(mobile.speakingChallenge, speakingChallenge(episode), episode.id);
    assert.deepEqual(mobile.intentCues, episode.intentCues, episode.id);
  }
});

test("mobile revision supplements the original glossary and preserves illustrated grammar examples", async () => {
  const route = await esmock.strict(file("app/api/mobile/revision/[slug]/route.ts"), {
    [file("lib/mobile-api.ts")]: mobileApi,
    [file("lib/published-course-reader.ts")]: {
      getPublishedLessonAndNext: async (slug: string) => ({ lesson: allCourseLessons.find(lesson => lesson.slug === slug) }),
    },
  });
  for (const lesson of allCourseLessons) {
    const { slug, trackId } = lesson;
    const result = await (await route.GET(null, { params: Promise.resolve({ slug }) })).json();
    assert.equal(result.lesson.words.length, lesson.words.length);
    if (trackId === "hsk-1") {
      assert.ok(result.illustration?.src, slug);
      assert.ok(result.glossary["您好"], slug);
      if (slug === "hsk1-first-connections") assert.ok(result.supplement.some(({ hanzi }: { hanzi: string }) => hanzi === "您好"));
    }
    if (trackId === "hsk-1" || trackId === "hsk-5" || trackId === "hsk-6" || slug === "your-first-hello") {
      assert.ok(result.grammarIllustrations.some(({ detail, example }: { detail?: unknown; example?: unknown }) => detail || example), slug);
    }
  }
});
