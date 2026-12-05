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

test('HSK isolated words keep their intended readings without overriding whole sentences', () => {
  assert.ok(buildAzureSsml(voice, '过').includes('ph="guo 5"'));
  assert.ok(buildAzureSsml(voice, '长').includes('ph="chang 2"'));
  assert.ok(buildAzureSsml(voice, '着').includes('ph="zhe 5"'));
  assert.ok(buildAzureSsml(voice, '只').includes('ph="zhi 3"'));
  assert.ok(buildAzureSsml(voice, '地').includes('ph="de 5"'));
  assert.ok(buildAzureSsml(voice, '教').includes('ph="jiao 1"'));
  assert.ok(buildAzureSsml(voice, '啊').includes('ph="a 5"'));
  for (const text of ['我去过北京。', '这件衣服比那件长。', '她认真地画画。', '他教我画画。', '地图在包里。'])
    assert.ok(!buildAzureSsml(voice, text).includes('<phoneme'));
});
