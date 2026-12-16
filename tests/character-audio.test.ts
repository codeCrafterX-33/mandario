import { test } from "node:test";
import assert from "node:assert/strict";
import { characterRecording } from "../lib/character-audio";
import { vocabularyPlaybackUrl } from "../lib/r2-vocabulary";
import recordings from "../lib/character-recordings.json";

test("Character Lab matches the entire reading and keeps tone distinctions", () => {
  const ren = characterRecording("人", "rén");
  assert.ok(ren);
  assert.equal(characterRecording("人", " RE\u0301N "), ren);
  assert.equal(characterRecording("人", "rèn"), undefined);
  assert.equal(characterRecording("人", "rén / rèn"), undefined);
  assert.equal(characterRecording("中国", "Zhōng guó"), characterRecording("中国", "zhōngguó"));
  assert.ok(characterRecording("中国", "zhōngguó"));
  for (const [key, url] of Object.entries(recordings)) {
    const [hanzi, pinyin] = key.split("|");
    assert.equal(characterRecording(hanzi, pinyin), vocabularyPlaybackUrl(url));
    assert.match(url, /^https:\/\/res\.cloudinary\.com\/dt4lwkxz4\/video\/upload\/v\d+\/mandario\/course-audio\/(?:hsk-[1-6]\/)?word-gemini-[a-f0-9]{24}\.mp3$/);
  }
});
