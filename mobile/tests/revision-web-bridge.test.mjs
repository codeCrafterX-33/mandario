import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildRevisionMount,
  decodeRevisionMessage,
  isRevisionDocument,
  publicRevisionAssetOrigin,
  REVISION_DOCUMENT_ORIGIN,
} from "../src/features/learn/revisionWebBridge.ts";

test("revision payloads are serialized as data even with JS and HTML delimiters in lesson text", () => {
  const payload = { lesson: { title: "A </script> \u2028 \u2029 \" title", slug: "sample" }, bookmark: "grammar-abc" };
  const js = buildRevisionMount(payload);
  assert.doesNotMatch(js, /<\/script|[\u2028\u2029]/);
  let seen;
  new Function("window", js)({ MandarioRevision: { mount(data) { seen = data; } } });
  assert.deepEqual(seen, payload);
});

test("the book is isolated from external navigation and private origins", () => {
  assert.ok(isRevisionDocument(REVISION_DOCUMENT_ORIGIN + "/"));
  assert.ok(isRevisionDocument("about:blank"));
  assert.ok(!isRevisionDocument(REVISION_DOCUMENT_ORIGIN + ".example.org/"));
  assert.ok(!isRevisionDocument(REVISION_DOCUMENT_ORIGIN + "/unexpected"));
  assert.ok(!isRevisionDocument("https://other.test/"));
  assert.equal(publicRevisionAssetOrigin("https://mandario.joincampusly.tech/api"), "https://mandario.joincampusly.tech");
  assert.equal(publicRevisionAssetOrigin("https://user:pass@mandario.joincampusly.tech/"), null);
  assert.equal(publicRevisionAssetOrigin("http://192.168.0.80:3000/"), null);
});

test("the book bridge accepts only its small validated message contract", () => {
  for (const type of ["ready", "back", "practice", "notes", "error"]) {
    assert.deepEqual(decodeRevisionMessage(JSON.stringify({ type })), { type });
  }
  assert.deepEqual(decodeRevisionMessage('{"type":"bookmark","value":"web:31"}'), { type: "bookmark", value: "web:31" });
  assert.deepEqual(decodeRevisionMessage('{"type":"bookmark","value":null}'), { type: "bookmark", value: null });
  assert.deepEqual(decodeRevisionMessage('{"type":"speak","text":"你好"}'), { type: "speak", text: "你好" });
  for (const value of [
    'not json', 'null', '{"type":"open","url":"https://other.test"}', '{"type":"back","url":"https://other.test"}',
    '{"type":"bookmark","value":42}', '{"type":"bookmark","value":"../../file"}', '{"type":"bookmark","value":"web:-3"}',
    '{"type":"speak","text":""}', JSON.stringify({ type: "speak", text: "长".repeat(513) }),
  ]) assert.equal(decodeRevisionMessage(value), null, value);
});

test("logging in to a protected revision route keeps the originating activity without accepting an outside destination", async () => {
  const { nativeLearningReturnPath } = await import("../src/auth/nativeReturnPath.ts");
  const route = "/learn/revision/hsk1-people-and-places";
  assert.equal(nativeLearningReturnPath(route, { fromLesson: "1", returnActivity: "hsk1-l2-pattern" }),
    route + "?fromLesson=1&returnActivity=hsk1-l2-pattern");
  assert.equal(nativeLearningReturnPath(route, { fromLesson: "1", returnActivity: "//other.test" }), route + "?fromLesson=1");
  assert.equal(nativeLearningReturnPath("https://other.test/"), undefined);
});
