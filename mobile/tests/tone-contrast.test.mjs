import { test } from "node:test";
import assert from "node:assert/strict";
import { act } from "react";
import { screen } from "./study-screen-host.mjs";
import * as tones from "../../lib/tone-contrast.ts";

test("native 320pt with large text: blind listen, retry, compare, advance and recover without grading writes", async t => {
  let saved = JSON.stringify({ order: [0,1,2,3,4,5,6,7], first: [], retry: null, revealed: false });
  let appState;
  const open = () => screen(t, "learn/characters/tones", () => assert.fail("No grading requests"), {
    "../../../../lib/tone-contrast": tones,
    "react-native": {
      useWindowDimensions: () => ({ width: 320, height: 640, fontScale: 1.6 }),
      AppState: { addEventListener: (_, listener) => { appState = listener; return { remove() {} }; } },
    },
    "@/components/StudyPainting": { StudyPainting: () => null },
    "@/components/ScreenSkeleton": { SkeletonBar: () => null },
    "expo-router": { useRouter: () => ({ replace() {} }) },
    "lucide-react-native": { Minus: () => null, ArrowDownRight: () => null, Square: () => null },
    "@react-native-async-storage/async-storage": {
      getItem: async key => { assert.equal(key, tones.toneStorageKey("learner")); return saved; },
      setItem: async (key, value) => { assert.equal(key, tones.toneStorageKey("learner")); saved = value; },
    },
  });
  const ui = await open();
  assert.doesNotMatch(ui.text(), /七|气|qī|qì|seven|breath/);
  assert.equal(ui.button(/First tone/), undefined);
  await ui.press(/Play recording/);
  assert.equal(ui.plays[0].url, tones.tonePairs[0][0].url);
  assert.equal(ui.plays[0].text, "");
  await act(async () => appState("background"));
  await act(async () => ui.plays[0].onFinished());
  assert.equal(ui.button(/First tone/), undefined);
  await ui.press(/Play recording/);
  await act(async () => ui.plays[1].onError());
  assert.match(ui.text(), /couldn.t play/i);
  await ui.press(/Retry audio/);
  await act(async () => ui.plays[2].onFinished());
  await ui.press(/Fourth tone/);
  assert.match(ui.text(), /You heard the first tone/);
  assert.match(ui.text(), /七.*qī.*seven/);
  assert.match(ui.text(), /气.*qì.*air, breath/);
  await ui.press(/qì/);
  assert.equal(ui.plays[3].url, tones.tonePairs[0][1].url);
  await ui.press(/Next sound/);
  assert.doesNotMatch(ui.text(), /七|气|qī|qì/);
  const reopened = await open();
  assert.match(reopened.text(), /2 of 8/);
  assert.equal(reopened.plays.length, 0);
  assert.equal(reopened.button(/First tone/), undefined);
});
