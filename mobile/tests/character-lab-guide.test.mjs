import { test } from "node:test";
import assert from "node:assert/strict";
import { screen } from "./study-screen-host.mjs";

test("native Character Lab help expands one topic, pushes the right tools, and labels its worksheet handoff", async t => {
  const routes = [];
  const external = [];
  let fail = true;
  let studioHeader;
  const guide = await screen(t, "learn/characters/guide", () => assert.fail("This guide does not fetch practice or profile data"), {
    "expo-router": { useRouter: () => ({ push: route => routes.push(route), replace: route => routes.push(route) }) },
    "@/components/StudioHeader": { StudioHeader: props => { studioHeader = props; return null; } },
    "react-native": { Platform:{OS:"android"}, Linking: {
      openURL: async url => {
        external.push(url);
        if (fail) throw Error("Browser unavailable");
      },
    } },
  });

  assert.match(guide.text(), /How to use Character Lab/);
  assert.deepEqual(guide.busyLabels(), []);
  const closed = guide.button(/^Stroke order$/);
  assert.equal(closed.accessibilityState.expanded, false);
  await guide.press(/^Stroke order$/);
  assert.equal(guide.button(/^Stroke order$/).accessibilityState.expanded, true);
  assert.match(guide.text(), /Stroke order X-ray/);
  await guide.press(/^Open HSK 1 characters$/);
  assert.deepEqual(routes.pop(), { pathname: "/learn/characters", params: { level: "1" } });

  await guide.press(/^Radicals$/);
  assert.equal(guide.button(/^Stroke order$/).accessibilityState.expanded, false);
  assert.match(guide.text(), /水/);
  await guide.press(/^Open HSK 3 characters$/);
  assert.deepEqual(routes.pop(), { pathname: "/learn/characters", params: { level: "3" } });

  await guide.press(/^Pinyin and tones$/);
  await guide.press(/^Try Tone contrast$/);
  assert.equal(routes.pop(), "/learn/characters/tones");

  await guide.press(/^Worksheets$/);
  const tool = guide.button(/^Make a handwriting worksheet$/);
  assert.equal(tool.accessibilityHint, "Opens in a browser");
  await guide.press(/^Make a handwriting worksheet$/);
  assert.match(guide.text(), /Couldn’t open the worksheet/);
  fail = false;
  await guide.press(/^Make a handwriting worksheet$/);
  assert.doesNotMatch(guide.text(), /Couldn’t open the worksheet/);
  assert.deepEqual(external, Array(2).fill("https://example.test/learn/characters/worksheet"));

  await guide.press(/^Sharing with a tutor$/);
  assert.match(guide.text(), /Open in Mandario/);
  assert.doesNotMatch(guide.text(), /Jyutping|Cantonese/);
  await guide.press(/^Browse lessons$/);
  assert.equal(routes.pop(), "/(tabs)/learn");
  studioHeader.backTarget.goBack();
  assert.equal(routes.pop(), "/learn/characters");
});

test("the guide is available from Character Lab before its catalog finishes loading", async t => {
  const routes = [];
  const lab = await screen(t, "learn/characters", async () => new Promise(() => {}), {
    "expo-router": { useRouter: () => ({ push: route => routes.push(route) }) },
  });
  assert.ok(lab.busyLabels().includes("Loading characters"));
  const guide = lab.button(/^How to use Character Lab$/);
  assert.equal(guide.accessibilityRole, "link");
  assert.ok(guide.style({ pressed: false })[0].minHeight >= 48);
  await lab.press(/^How to use Character Lab$/);
  assert.deepEqual(routes, ["/learn/characters/guide"]);
});


test("Logan’s worksheet guide opens the native editor on iOS", async t => {
  const routes = [];
  const guide = await screen(t, "learn/characters/guide", () => assert.fail("guide made an unexpected fetch"), {
    "expo-router": { useRouter: () => ({ push: route => routes.push(route) }) },
    "react-native": { Linking: { openURL: () => assert.fail("iOS worksheet should not open Safari") } },
  });
  await guide.press(/^Worksheets$/);
  assert.equal(guide.button(/^Make a handwriting worksheet$/).accessibilityHint,undefined);
  await guide.press(/^Make a handwriting worksheet$/);
  assert.deepEqual(routes,["/learn/characters/worksheet"]);
});
