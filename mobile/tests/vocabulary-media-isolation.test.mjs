import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { loadModule } from "./study-screen-host.mjs";

test("native vocabulary URL formatting needs no server manifest loader or signing configuration", () => {
  const urls = loadModule("../../lib/r2-vocabulary.ts");
  const known = JSON.parse(readFileSync(new URL("../../lib/r2-existing-audio-objects.json", import.meta.url)));
  const [recording, key] = Object.entries(known)[0];
  assert.equal(urls.vocabularyObjectKey(recording), key);
  assert.equal(urls.directVocabularyPlaybackUrl(recording), "/api/audio/vocabulary?" + new URLSearchParams({ key }));
  assert.equal(urls.vocabularyObjectKey("https://example.invalid/unpublished.mp3"), undefined);
  assert.equal(urls.isPlayableAudioKey, undefined);
});
