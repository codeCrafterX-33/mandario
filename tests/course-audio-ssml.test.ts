import assert from "node:assert/strict";
import test from "node:test";
import { buildAzureSsml } from "../scripts/generate-hsk-course-audio.mjs";

const voice = "zh-CN-Xiaochen:DragonHDLatestNeural";
test("isolated nǐ and wǒ explicitly retain their third-tone pronunciation", () => {
  for (const [text, phoneme] of [["你", "ni 3"], ["我", "wo 3"]]) {
    const ssml = buildAzureSsml(voice, text);
    assert.ok(ssml.includes(`<phoneme alphabet="sapi" ph="${phoneme}">${text}</phoneme>`));
    assert.ok(ssml.includes('temperature=0.3'));
    assert.ok(ssml.includes('<break time="120ms"/>'));
    assert.ok(ssml.includes('<break time="180ms"/>'));
    assert.ok(!ssml.includes("<prosody"));
  }
});
test("isolated tone overrides do not force third tones inside sentences or tone-sandhi pairs", () => {
  for (const text of ["你好", "你叫什么名字？", "我是学生。", "我很好。"])
    assert.ok(!buildAzureSsml(voice, text).includes("<phoneme"));
  assert.ok(buildAzureSsml(voice, "看见 / 听见").includes('看见<break time="350ms"/>听见'));
  assert.ok(buildAzureSsml(voice, "< & >").includes("&lt; &amp; &gt;"));
});
