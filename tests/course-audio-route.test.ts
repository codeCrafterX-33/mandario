import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "node:path";
import esmock from "esmock";
import { resolveCourseAudioUrl } from "../lib/course-audio";
import { COURSE_AUDIO_TEXT_LIMIT, courseAudioPlaybackUrl } from "../lib/course-audio-request";

import { vocabularyPlaybackUrl } from "../lib/r2-vocabulary";

const request = (path: string) => new Request(new URL(path, "https://localhost"));

async function audioRoute({ configured = true, userId = "learner" } = {}) {
  let authCalls = 0;
  const mod = await esmock.strict(resolve("app/api/learn/audio/route.ts"), {
    "@clerk/nextjs/server": { auth: async () => { authCalls++; return { userId }; } },
    [resolve("lib/env-flags.ts")]: { isClerkConfigured: () => configured },
  });
  return { GET: mod.GET as (req: Request) => Promise<Response>, authCalls: () => authCalls };
}

test("the scoped playback URL encodes audio text, role and track", () => {
  const path = courseAudioPlaybackUrl(" 你好！ & ", "male", "hsk-6");
  const { pathname, searchParams } = new URL(path!, "https://localhost");
  assert.equal(pathname, "/api/learn/audio");
  assert.equal(searchParams.get("text"), "你好！ &");
  assert.equal(searchParams.get("track"), "hsk-6");
  assert.equal(searchParams.get("role"), "male");
  assert.equal(courseAudioPlaybackUrl(" "), null);
  assert.equal(courseAudioPlaybackUrl("大".repeat(COURSE_AUDIO_TEXT_LIMIT + 1)), null);
});

test("the audio route checks auth before returning a recording and handles unavailable auth", async () => {
  const path = courseAudioPlaybackUrl("你好！", "male", "elementary-1")!;
  const missing = await audioRoute({ configured: false });
  assert.equal((await missing.GET(request(path))).status, 503);
  assert.equal(missing.authCalls(), 0);

  const signedOut = await audioRoute({ userId: "" });
  const response = await signedOut.GET(request(path));
  assert.equal(response.status, 401);
  assert.equal(response.headers.get("location"), null);
});

test("the audio route preserves track and voice precedence and routes migrated clips through vocabulary playback", async () => {
  const { GET } = await audioRoute();
  for (const { text, role, track } of [
    { text: "你好！", role: "male", track: "elementary-1" },
    { text: "你好！", role: "male", track: "hsk-6" },
    { text: "麻", role: "female", track: "hsk-1" },
    { text: "你好", role: "female", track: "hsk-4" },
  ] as const) {
    const expected = resolveCourseAudioUrl(text, role, track);
    assert.ok(expected, `no fixture recording for ${text}`);
    const response = await GET(request(courseAudioPlaybackUrl(text, role, track)!));
    assert.equal(response.status, 307);
    assert.match(response.headers.get("cache-control") ?? "", /private, no-store/);
    assert.equal(response.headers.get("location"), vocabularyPlaybackUrl(expected));
  }
});

test("unknown recordings return 404 so playback can fall back to speech", async () => {
  const { GET } = await audioRoute();
  const path = courseAudioPlaybackUrl("不存在的测试句子xyz", "female", "hsk-6")!;
  const response = await GET(request(path));
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("location"), null);
});

test("the audio route rejects out-of-scope parameters without returning an audio URL", async () => {
  const { GET } = await audioRoute();
  for (const params of [
    "",
    "?text=你好&track=other",
    "?text=你好&role=other",
    `?text=${"大".repeat(COURSE_AUDIO_TEXT_LIMIT + 1)}`,
  ]) {
    const response = await GET(request("/api/learn/audio" + params));
    assert.equal(response.status, 400);
    assert.equal(response.headers.get("location"), null);
  }
});

test("native audio URL lookup uses the same published recording and requires a session", async () => {
  const path = courseAudioPlaybackUrl("你好！", "male", "elementary-1")!;
  const { GET } = await audioRoute();
  const redirect = await GET(request(path));
  const response = await GET(request(`${path}&format=url`));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { url: redirect.headers.get("location") });
  assert.match(response.headers.get("cache-control") ?? "", /private, no-store/);
  const signedOut = await audioRoute({ userId: "" });
  assert.equal((await signedOut.GET(request(`${path}&format=url`))).status, 401);
});

test("direct course R2 playback requires an allowlisted course key", async () => {
  const validKey = "course/elementary-1/" + "a".repeat(64) + ".mp3";
  const url = (key: string) => "/api/audio/vocabulary?" + new URLSearchParams({ key });
  let recording = url(validKey);
  const audio = await esmock.strict(resolve("app/api/learn/audio/route.ts"), {
    "@clerk/nextjs/server": { auth: async () => ({ userId: "learner" }) },
    [resolve("lib/env-flags.ts")]: { isClerkConfigured: () => true },
    [resolve("lib/course-audio.ts")]: { resolveCourseAudioUrl: () => recording },
    [resolve("lib/r2-vocabulary-allowlist.ts")]: { isCourseAudioKey: (key: string) => key === validKey },
    [resolve("lib/r2-vocabulary.ts")]: {
      audioObjectPlaybackUrl: url,
      vocabularyPlaybackUrl: (url: string) => url,
    },
  });
  const path = courseAudioPlaybackUrl("你好！", "female", "elementary-1")!;
  const web = await audio.GET(request(path));
  assert.equal(web.status, 307);
  assert.equal(web.headers.get("location"), url(validKey));
  const native = await audio.GET(request(path + "&format=url"));
  assert.deepEqual(await native.json(), { url: url(validKey) });
  for (const key of [validKey.replace(/a{64}/, "b".repeat(64)), "characters/review/other.mp3"]) {
    recording = url(key);
    assert.equal((await audio.GET(request(path))).status, 404);
  }
});
