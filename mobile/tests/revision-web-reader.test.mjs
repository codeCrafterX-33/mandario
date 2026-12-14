import assert from "node:assert/strict";
import { test } from "node:test";
import React, { act } from "react";
import * as bridge from "../src/features/learn/revisionWebBridge.ts";
import { screen } from "./study-screen-host.mjs";

const lesson = { slug: "example", trackId: "hsk-1", number: 2, title: "Example </script>", chinese: "你好", pinyin: "nǐ hǎo" };
const key = "mandario:revision-bookmark:learner:example";

async function open(t, { canRenderBook = true, canGoBack = false, fromLesson = true } = {}) {
  const launches = [], destinations = [];
  const storage = new Map([[key, "grammar-example"]]);
  let frame;
  const ui = await screen(t, "learn/revision/[slug]", async (path, options) => {
    if (path === "/api/mobile/revision") return { series: [] };
    assert.equal(path, "/api/mobile/revision/example");
    assert.equal(options.token, "session-test");
    return { lesson, glossary: { 你好: "nǐ hǎo" } };
  }, {
    "@/features/learn/RevisionReader": { RevisionReader: () => null },
    "./revisionWebBridge": bridge,
    "./revisionNativeDocument.generated": { REVISION_NATIVE_HTML: "<!doctype html><html></html>" },
    "@react-native-async-storage/async-storage": {
      getItem: async key => storage.get(key) ?? null,
      setItem: async (key, value) => { storage.set(key, value); },
      removeItem: async key => { storage.delete(key); },
    },
    "react-native": { Platform: { OS: "ios" }, ActivityIndicator: () => null,
      TurboModuleRegistry: { get: () => canRenderBook ? {} : null } },
    "react-native-webview": {
      WebView(props) {
        frame = props;
        React.useImperativeHandle(props.ref, () => ({ injectJavaScript: js => launches.push(js) }));
        return null;
      },
    },
    "expo-router": {
      useLocalSearchParams: () => fromLesson
        ? { slug: lesson.slug, fromLesson: "1", returnActivity: "hsk1-l2-pattern" }
        : { slug: lesson.slug },
      useRouter: () => ({
        canGoBack: () => canGoBack,
        back: () => destinations.push("back"),
        replace: route => destinations.push(route),
        push: route => destinations.push(route),
      }),
    },
  }, { "@/features/learn/RevisionWebReader": "../src/features/learn/RevisionWebReader.tsx" });
  function message(event, origin = bridge.REVISION_DOCUMENT_ORIGIN + "/") {
    return act(async () => frame.onMessage({ nativeEvent: { url: origin, data: JSON.stringify(event) } }));
  }
  return { ...ui, frame: () => frame, launches, destinations, storage, message };
}

test("the native lesson opens the embedded reader with lesson data and the old bookmark, without the account credentials", async t => {
  const ui = await open(t);
  assert.equal(ui.frame().sharedCookiesEnabled, false);
  assert.equal(ui.frame().allowFileAccess, false);
  assert.equal(ui.frame().source.baseUrl, bridge.REVISION_DOCUMENT_ORIGIN + "/");
  assert.equal(ui.frame().onShouldStartLoadWithRequest({ url: "https://phishing.test/" }), false);
  await act(async () => ui.frame().onLoadEnd());
  assert.match(ui.launches[0], /grammar-example/);
  assert.match(ui.launches[0], /Back to lesson/);
  assert.doesNotMatch(ui.launches[0], /learner|session-test|<\/script>/);
});

test("the embedded book only acts on messages from its own ready document and preserves the lesson activity", async t => {
  const ui = await open(t);
  await ui.message({ type: "back" });
  assert.deepEqual(ui.destinations, []);
  await ui.message({ type: "ready" });
  await ui.message({ type: "speak", text: "你好" });
  assert.deepEqual(ui.plays, [{ text: "你好" }]);
  await ui.message({ type: "bookmark", value: "web:30" }, "https://phishing.test/");
  assert.equal(ui.storage.get(key), "grammar-example");
  await ui.message({ type: "bookmark", value: "web:31.5" });
  assert.equal(ui.storage.get(key), "web:31.5");
  await ui.message({ type: "bookmark", value: null });
  assert.equal(ui.storage.has(key), false);
  await ui.message({ type: "back" });
  assert.deepEqual(ui.destinations.at(-1), {
    pathname: "/learn/[slug]", params: { slug: "example", activity: "hsk1-l2-pattern" },
  });
  await ui.message({ type: "notes" });
  assert.deepEqual(ui.destinations.at(-1), { pathname: "/profile/notes", params: { lesson: "example" } });
});

test("full-screen reading hides the pinned Back link and drawer without reloading the book", async t => {
  const ui = await open(t);
  const document = ui.frame().source;
  assert.ok(!ui.button(/^Mandario home$/));
  assert.ok(ui.button(/^Back to lesson$/).style.minHeight >= 48);
  assert.equal(ui.all("menu").length, 1);
  await ui.message({ type: "ready" });
  await ui.message({ type: "reading", active: true });
  assert.ok(!ui.button(/^Back to lesson$/));
  assert.equal(ui.all("menu").length, 0);
  assert.equal(ui.frame().source, document);
  await ui.message({ type: "reading", active: false });
  assert.ok(ui.button(/^Back to lesson$/));
  assert.equal(ui.all("menu").length, 1);
  assert.equal(ui.frame().source, document);
  assert.equal(ui.launches.length, 0, "the reading-mode transition did not re-open the book");
  await ui.press(/^Back to lesson$/);
  assert.deepEqual(ui.destinations, [{ pathname: "/learn/[slug]", params: { slug: "example", activity: "hsk1-l2-pattern" } }]);
});

test("a warm native return pops the stack, while a cold library open returns to lesson notebooks", async t => {
  const warm = await open(t, { canGoBack: true });
  await warm.press(/^Back to lesson$/);
  assert.deepEqual(warm.destinations, ["back"]);
  const cold = await open(t, { fromLesson: false });
  assert.ok(!cold.button(/^Mandario home$/));
  await cold.press(/^Lesson notebooks$/);
  assert.deepEqual(cold.destinations, ["/learn/revision"]);
});

test("a book error exits reading mode and restores one Back link plus retry", async t => {
  const ui = await open(t);
  await ui.message({ type: "ready" });
  await ui.message({ type: "reading", active: true });
  await ui.message({ type: "error" });
  assert.equal(ui.all("menu").length, 1);
  assert.ok(ui.button(/^Back to lesson$/));
  assert.ok(ui.button(/^Try again$/));
  assert.equal(ui.all("button").length, 2);
});

test("a development build without the native reader opens the lesson route without importing WebView", async t => {
  const ui = await open(t, { canRenderBook: false });
  assert.ok(!ui.frame(), "an older app must not instantiate a missing native module");
  assert.match(ui.text(), /This build needs an update to open the revision book/);
  assert.ok(ui.button(/^Back to lesson$/));
  assert.equal(ui.all("button").length, 1);
});

test("study notes keep the note loading state until the shared reader is ready", async t => {
  const note = { id: "tea", title: "茶", content: "你好 </script>\nchá", revision: 1, lessonSlug: null };
  let frame, launch;
  const ui = await screen(t, "profile/notes/[noteId]", async () => ({ notes: [note] }), {
    "expo-router": { useLocalSearchParams: () => ({ noteId: note.id }), useRouter: () => ({}) },
    "@/features/profile/NoteLessonPicker": { NoteLessonPicker: () => null },
    "@/features/learn/RevisionBookShell": { RevisionBookShell: () => null },
    "./revisionWebBridge": bridge,
    "./revisionNativeDocument.generated": { REVISION_NATIVE_HTML: "<html></html>" },
    "@react-native-async-storage/async-storage": { getItem: async key => key === "mandario:note-page:learner:tea" ? "0" : null },
    "react-native": { TurboModuleRegistry: { get: () => ({}) } },
    "react-native-webview": { WebView(props) {
      frame = props;
      React.useImperativeHandle(props.ref, () => ({ injectJavaScript: js => { launch = js; } }));
      return null;
    } },
  }, { "@/features/learn/RevisionWebReader": "../src/features/learn/RevisionWebReader.tsx" });
  assert.deepEqual(ui.busyLabels(), ["Loading study note"]);
  await act(async () => frame.onLoadEnd());
  assert.match(launch, /你好/);
  assert.match(launch, /"bookmark":"0"/);
  assert.doesNotMatch(launch, /<\/script>|session-test/);
  await act(async () => frame.onMessage({ nativeEvent: { url: bridge.REVISION_DOCUMENT_ORIGIN, data: '{"type":"ready"}' } }));
  assert.deepEqual(ui.busyLabels(), []);
  await ui.press(/^Edit$/);
  assert.equal(ui.all("input")[1].value, note.content);
});
