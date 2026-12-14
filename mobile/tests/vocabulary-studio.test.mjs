import assert from "node:assert/strict";
import { test } from "node:test";
import { act } from "react";
import * as typing from "../../lib/pinyin-typing.ts";
import { loadModule, screen } from "./study-screen-host.mjs";
import * as savedWords from "../src/features/vocabulary/savedWords.ts";
import * as quiz from "../../lib/vocabulary-quiz.ts";

const native = (params = {}, push = () => {}) => ({
  "@react-native-async-storage/async-storage": { getAllKeys: async () => [], setItem: async () => {}, removeItem: async () => {} },
  "@/features/vocabulary/savedWords": savedWords,
  "../../../lib/vocabulary-quiz": quiz,
  "../../../lib/pinyin-typing": typing,
  "expo-router": { useLocalSearchParams: () => params, useRouter: () => ({ push, back() {} }) },
  "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 0 }) },
  "lucide-react-native": { Volume2: () => null, Bookmark: () => null, Trash2: () => null },
  "react-native-reanimated": {
    default: { View: ({ children }) => children }, __esModule: true, runOnJS: fn => fn,
    useSharedValue: value => ({ value, get() { return this.value; }, set(v) { this.value = v; } }),
    useReducedMotion: () => true, useAnimatedStyle: () => ({}), interpolate: () => 0, withSpring: v => v,
  },
});
const card = { id: "six", hskLevel: 2, hanzi: "已经", pinyin: "yǐjīng", english: "already", trackId: "hsk-2", lessonNumber: 6,
  progress: { masteryLevel: 0, nextReviewAt: "2020-01-01T00:00:00Z" } };
const fresh = { ...card, id: "new", hanzi: "早上", pinyin: "zǎoshang", english: "morning", progress: null };
const response = { items: [card, fresh], savedWords: [{hanzi:card.hanzi, pinyin:card.pinyin, meaning:card.english}],
  decks: [{number: 6, title:"At home"}, {number: 7, title:"At school"}], previewMode: false };

test("only the current flashcard primes audio; a tap takes the silent player without a second request", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const url = id => "https://res.cloudinary.com/test/video/upload/v1/mandario/course-audio/hsk-2/" + id + ".mp3";
  const items = [card, fresh].map(word => ({ ...word, audioUrl: url(word.id) }));
  const events = [];
  const audio = loadModule("../src/audio/useMandarioAudio.ts", {
    "expo-audio": {
      setAudioModeAsync: async () => { events.push("configure"); },
      createAudioPlayer: ({ uri }) => {
        const name = uri.split("/").at(-1);
        events.push("load " + name);
        return {
          currentStatus: { playbackState: "loading" },
          addListener: () => ({ remove() {} }),
          setPlaybackRate: rate => events.push("rate " + rate),
          play: () => events.push("play " + name),
          pause: () => events.push("pause " + name),
          remove: () => events.push("remove " + name),
          release: () => events.push("release " + name),
        };
      },
    },
    "expo-speech": { speak: () => assert.fail("unexpected speech") },
    "@/api/client": { assetUrl: value => value },
  });
  const ui = await screen(t, "(tabs)/vocabulary", async () => ({ ...response, items }), {
    ...native(), "@/audio/useMandarioAudio": audio,
  });
  const settle = () => act(() => t.mock.timers.tick(500));
  await ui.press(/^Next flashcard$/);
  await settle();
  assert.deepEqual(events, ["load new.mp3"], "skip swiped cards and never play on preload");
  await ui.press(/^Hear 早上$/);
  assert.deepEqual(events, ["load new.mp3", "configure", "rate 1", "play new.mp3"]);
  await ui.press(/^Previous flashcard$/);
  await settle();
  assert.equal(events.at(-1), "load six.mp3");
  assert.equal(events.length, 5, "warming another card cannot pause current playback");
  await ui.press(/^Quick Quiz$/);
  await settle();
  assert.deepEqual(events.slice(5), ["remove six.mp3", "release six.mp3"]);
  await ui.press(/^Flashcards$/);
  await ui.press(/^Hear 已经$/);
  await settle();
  assert.deepEqual(events.slice(7), ["pause new.mp3", "remove new.mp3", "configure", "load six.mp3", "rate 1", "play six.mp3"],
    "a quick tap starts immediately, cancelling the delayed load");
});

for (const reduced of [false, true]) {
  test("a short flashcard swipe browses once, never reveals or rates, Reduce Motion " + reduced, async t => {
    const mocks = native();
    const flips = [];
    Object.assign(mocks["react-native-reanimated"], {
      useReducedMotion: () => reduced,
      withTiming: (value, options) => { flips.push([value, options.duration]); return value; },
    });
    const ui = await screen(t, "(tabs)/vocabulary", async (_, opts) => {
      assert.notEqual(opts.method, "POST");
      return { ...response, items: [card, fresh, { ...fresh, id: "book", hanzi: "书" }] };
    }, mocks);
    const stage = () => ui.all("view").find(v => v.onAccessibilityTap && v.accessibilityState.selected);
    const gesture = () => ui.all("gesture")[0].gesture;
    const state = () => [stage().accessibilityLabel.split(",")[0], stage().accessibilityState.expanded];
    assert.equal(gesture().kind, "exclusive");
    assert.deepEqual(gesture().handlers.map(h => h.kind), ["pan", "tap"]);
    const [pan, tap] = gesture().handlers.map(h => h.config);
    assert.deepEqual(pan.activeOffsetX, [-7, 7]);
    assert.deepEqual(pan.failOffsetY, [-9, 9]);
    assert.equal(tap.maxDistance, 7);
    const swipe = (dx, dy, velocityX, ok = true) => act(async () => {
      const [drag, press] = gesture().handlers.map(h => h.config);
      drag.onBegin({ absoluteX: 180, absoluteY: 420 });
      const event = { absoluteX: 180 + dx, absoluteY: 420 + dy, velocityX, translationX: 0 };
      drag.onUpdate(event);
      drag.onEnd(event, ok);
      press.onEnd(event, false);
    });
    await swipe(-34, 4, -250);
    assert.deepEqual(state(), ["早上", false]);
    await swipe(34, 4, 250);
    assert.deepEqual(state(), ["已经", false]);
    await swipe(14, 2, 410);
    assert.deepEqual(state(), ["书", false]); // wraps, including on a quick flick
    await swipe(-15, 2, -15);
    await swipe(-20, 1, 480); // reversed release
    await swipe(70, 1, 500, false); // cancelled
    await swipe(32, 72, 80); // vertical intent
    assert.deepEqual(state(), ["书", false]);
    await act(async () => gesture().handlers[1].config.onEnd({}, true));
    assert.deepEqual(state(), ["书", true]);
    await swipe(-30, 0, 0);
    assert.deepEqual(state(), ["已经", false]);
    await act(async () => stage().onAccessibilityTap());
    assert.deepEqual(state(), ["已经", true]);
    await act(async () => stage().onAccessibilityAction({ nativeEvent: { actionName: "activate" } }));
    assert.deepEqual(state(), ["已经", false]);
    assert.equal(flips.some(([angle, duration]) => angle === 180 && duration === 280), !reduced);
  });
}

test("web carousel exposes five of seven slots; side taps select, center and toolbar reveal the same word", async t => {
  const items = [card, fresh, ...Array.from({ length: 7 }, (_, i) => ({
    ...fresh, id: "book" + i, hanzi: "书" + i,
  }))];
  const ui = await screen(t, "(tabs)/vocabulary", async (_, opts) => {
    assert.notEqual(opts.method, "POST");
    return { ...response, items };
  }, native());
  const cards = () => ui.all("view").filter(v => v.onAccessibilityTap);
  const center = () => cards().find(v => v.accessibilityState.selected);
  const stage = ui.all("view").find(v => v.testID === "vocabulary-carousel-stage");
  assert.ok(stage && !stage.accessible);
  assert.equal(cards().length, 7);
  assert.equal(cards().filter(v => v.accessible).length, 5);
  assert.equal(cards().filter(v => v.accessible && /, select flashcard$/.test(v.accessibilityLabel)).length, 4);
  assert.match(center().accessibilityLabel, /^已经, yǐjīng, reveal meaning$/);
  assert.match(ui.text(), /Card 1 \/ 9 · Learning/);
  for (const label of [/^Previous flashcard$/, /^Next flashcard$/, /^Hear 已经$/, /^Remove 已经$/,
    /^Reveal meaning$/, /^Still learning$/, /^Got it$/]) {
    const control = ui.button(label);
    const opacity = pressed => Object.assign({}, ...control.style({ pressed })).opacity ?? 1;
    assert.ok(opacity(true) < opacity(false), String(label));
  }
  await act(async () => stage.onLayout({ nativeEvent: { layout: { width: 360 } } }));
  const tap = x => act(async () => ui.all("gesture")[0].gesture.handlers[1].config.onEnd({ x, y: 120 }, true));
  await tap(348);
  assert.match(center().accessibilityLabel, /^早上, zǎoshang, reveal meaning$/);
  assert.match(ui.text(), /Card 2 \/ 9 · New/);
  await ui.press(/^Listen$/);
  assert.equal(ui.plays.at(-1).text, "早上");
  await tap(180);
  assert.match(center().accessibilityLabel, /morning, hide meaning$/);
  await ui.press(/^Hide meaning$/);
  assert.match(center().accessibilityLabel, /, reveal meaning$/);
  await ui.press(/^Reveal meaning$/);
  await tap(12);
  assert.match(center().accessibilityLabel, /^已经, yǐjīng, reveal meaning$/);
  await tap(12);
  assert.match(center().accessibilityLabel, /^书6,/);
  await act(async () => cards().find(v => /^已经,/.test(v.accessibilityLabel)).onAccessibilityTap());
  assert.match(center().accessibilityLabel, /^已经, yǐjīng, reveal meaning$/);
  await ui.press(/^Pinyin: On$/);
  assert.match(center().accessibilityLabel, /^已经, reveal meaning$/);
});

test("only the flashcard stage reaches both phone edges, respecting asymmetric safe areas", async t => {
  const flatten = style => Object.assign({}, ...[style].flat());
  for (const [width, left, right] of [[390, 0, 0], [320, 0, 0], [600, 47, 8], [834, 0, 0]]) {
    const ui = await screen(t, "(tabs)/vocabulary", async () => response, {
      ...native(),
      "react-native": { useWindowDimensions: () => ({ width, height: 844, fontScale: 1 }) },
      "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 0, bottom: 0, left, right }) },
    });
    const page = flatten(ui.all("scroll").find(view => !view.horizontal).contentContainerStyle);
    const host = ui.all("view").find(view => view.onLayout && view.children?.[0]?.props?.children?.[0]?.type?.name === "VocabularyFlashcardCarousel");
    const [study, deck] = host.children;
    const toolbar = study.props.children[1];
    const stage = flatten(ui.all("view").find(view => view.testID === "vocabulary-carousel-stage").style);
    for (const [edge, safe] of [["Left", left], ["Right", right]]) {
      const gutter = page["padding" + edge];
      const outer = gutter + (flatten(host.style)["margin" + edge] ?? 0);
      assert.equal(gutter, Math.max(20, safe));
      if (width <= 640) {
        assert.equal(outer, safe);
        assert.equal(flatten(study.props.style).borderWidth ?? 0, 0);
        assert.equal(stage["borderTop" + edge + "Radius"] ?? 0, 0);
        assert.equal(outer + flatten(toolbar.props.style)["margin" + edge], gutter);
        assert.equal(outer + flatten(deck.props.style)["margin" + edge], gutter);
      } else {
        assert.equal(outer, gutter);
        assert.ok(stage["borderTop" + edge + "Radius"] > 0);
      }
    }
  }
});

test("a one-word deck still flips on tap but cannot swipe or advance", async t => {
  const ui = await screen(t, "(tabs)/vocabulary", async () => ({ ...response, items: [card] }), native());
  const tap = ui.all("gesture")[0].gesture;
  assert.equal(tap.kind, "tap");
  assert.ok(!ui.button(/Next flashcard/));
  await act(async () => tap.config.onEnd({}, true));
  assert.ok(ui.all("view").find(v => v.onAccessibilityTap).accessibilityState.expanded);
});

test("a slow deck keeps the toolbar and switches the placeholder to the chosen study mode", async t => {
  const request = Promise.withResolvers();
  const ui = await screen(t, "(tabs)/vocabulary", () => request.promise, native());
  assert.deepEqual(ui.busyLabels(), ["Loading flashcards"]);
  assert.ok(ui.all("input").some(input => input.accessibilityLabel === "Search vocabulary"));
  await ui.press(/^Quick Quiz$/);
  assert.deepEqual(ui.busyLabels(), ["Loading quick quiz"]);
  await act(async () => request.resolve(response));
  assert.deepEqual(ui.busyLabels(), []);
  assert.match(ui.text(), /已经/);
});

test("visible dropdowns preserve the scoped filter, current word and secondary navigation", async t => {
  const paths = [];
  const ui = await screen(t, "(tabs)/vocabulary", async () => response,
    native({ track: "hsk-2", lesson: "6" }, path => paths.push(path)));
  assert.ok(ui.button(/^Level: HSK 2$/));
  assert.ok(ui.button(/^Lesson deck: HSK 2 lessons$/));
  assert.ok(ui.button(/^Lesson: 6. At home$/));
  await ui.press(/^New$/);
  assert.equal(ui.button(/^New$/).accessibilityState.selected, true);
  assert.match(ui.text(), /早上/);
  assert.doesNotMatch(ui.text(), /已经/);
  await ui.press(/^Word Bank$/);
  await ui.press(/^Progress$/);
  await ui.press(/^Quizzes$/);
  assert.deepEqual(paths, ["/vocabulary/word-bank", "/vocabulary/progress?track=hsk-2&lesson=6", "/quizzes"]);
});

for (const reduced of [false, true]) {
  test("level, deck and lesson reset independently at small widths; Reduce Motion " + reduced, async t => {
    const mocks = native();
    let modal;
    mocks["react-native-reanimated"].useReducedMotion = () => reduced;
    mocks["react-native"] = {
      useWindowDimensions: () => ({ width: 320, height: 568, fontScale: 1.6 }),
      Modal: props => { modal = props; return props.children; },
    };
    const reads = [];
    const ui = await screen(t, "(tabs)/vocabulary", async (url, opts) => {
      assert.notEqual(opts.method, "POST");
      reads.push(url);
      return response;
    }, mocks);
    const panel = ui.all("view").find(v => v.testID === "vocabulary-filters");
    const paper = ui.all("view").find(v => v.testID === "vocabulary-filter-paper");
    assert.equal(panel.style.padding, 8);
    assert.equal(paper.pointerEvents, "none");
    assert.equal(paper["aria-hidden"], true);
    for (const label of ["All words", "Due", "Saved", "New", "Quick Quiz", "Flashcards", "Pinyin: On"]) {
      assert.ok(ui.button(new RegExp("^" + label + "$")));
    }
    assert.ok(!ui.button(/^Lesson:/));
    await ui.press(/^Level: All levels$/);
    assert.equal(modal.animationType, reduced ? "none" : "fade");
    assert.equal(ui.all("button").find(button => button.accessibilityLabel === "All levels").accessibilityState.selected, true);
    await ui.press(/^HSK 1$/);
    assert.match(reads.at(-1), /level=1$/);
    assert.ok(ui.button(/^Lesson deck: All decks$/));
    assert.ok(!ui.button(/^Lesson:/));
    await ui.press(/^Level: HSK 1$/);
    await ui.press(/^All levels$/);
    assert.ok(ui.button(/^Level: All levels$/));
    await ui.press(/^Lesson deck: All decks$/);
    await ui.press(/^HSK 2 lessons$/);
    assert.match(reads.at(-1), /track=hsk-2$/);
    assert.ok(ui.button(/^Level: HSK 2$/));
    await ui.press(/^Lesson: All lessons$/);
    await ui.press(/^7. At school$/);
    assert.match(reads.at(-1), /track=hsk-2&lesson=7$/);
    await ui.press(/^Lesson: 7. At school$/);
    await ui.press(/^All lessons$/);
    assert.ok(ui.button(/^Lesson: All lessons$/));
    await ui.press(/^Lesson deck: HSK 2 lessons$/);
    await ui.press(/^Elementary I lessons$/);
    assert.match(reads.at(-1), /track=elementary-1$/);
    assert.ok(ui.button(/^Level: Elementary I$/));
    await ui.press(/^Lesson deck: Elementary I lessons$/);
    await ui.press(/^All decks$/);
    assert.ok(!ui.button(/^Lesson:/));
    assert.ok(ui.button(/^Level: All levels$/));
    await ui.press(/^Level: All levels$/);
    await act(async () => modal.onRequestClose());
    assert.equal(ui.button(/^Level: All levels$/).accessibilityState.expanded, false);
  });
}

test("saved words and progress never flash an empty state before their first response", async t => {
  for (const [route, label, empty] of [
    ["vocabulary/word-bank", "Loading your saved words", /Bookmark words/],
    ["vocabulary/progress", "Loading vocabulary progress", /0 tracked words/],
  ]) {
    const request = Promise.withResolvers();
    const ui = await screen(t, route, () => request.promise, native());
    assert.deepEqual(ui.busyLabels(), [label]);
    assert.doesNotMatch(ui.text(), empty);
    await act(async () => request.resolve({ items: [], savedWords: [] }));
    assert.deepEqual(ui.busyLabels(), []);
    assert.match(ui.text(), empty);
  }
});

test("the lesson handoff keeps its deck, browsing and searching never rates, Saved/New respect a prior miss", async t => {
  const reads = [];
  const ui = await screen(t,"(tabs)/vocabulary", async (url,opts) => {
    assert.notEqual(opts.method,"POST");
    reads.push(url);
    return response;
  },native({track:"hsk-2",lesson:"6"}));
  assert.match(reads[0],/track=hsk-2&lesson=6/);
  assert.match(ui.text(),/已经/);
  await ui.press(/Next flashcard/);
  assert.match(ui.text(),/早上/);
  await ui.press(/Previous flashcard/);
  assert.match(ui.text(),/已经/);
  await ui.press(/^New$/);
  assert.doesNotMatch(ui.text(),/已经/);
  assert.match(ui.text(),/早上/);
  await ui.press(/^Saved$/);
  assert.match(ui.text(),/已经/);
  assert.doesNotMatch(ui.text(),/早上/);
  await ui.press(/^All words$/);
  await act(async () => ui.all("input")[0].onChangeText("zaoshang"));
  assert.match(ui.text(),/早上/);
  assert.doesNotMatch(ui.text(),/已经/);
  await ui.press(/^Lesson: 6. At home$/);
  await ui.press(/^7. At school$/);
  assert.match(reads.at(-1),/track=hsk-2&lesson=7/);
});

test("Quick Quiz uses web options and records one answer even when its due card leaves the deck", async t => {
  const posts = [];
  const ui = await screen(t,"(tabs)/vocabulary", async (url,opts) => {
    if (opts.method !== "POST") return posts.length ? {...response,items:[fresh]} : response;
    posts.push(opts.body);
    return {operationId: opts.body.operationId, progress:{masteryLevel:0}};
  },native({due:"1"}));
  await ui.press(/^Quick Quiz$/);
  const choices = quiz.buildVocabularyQuizOptions(card,response.items,response.items);
  for (const option of choices.options) assert.ok(ui.button(new RegExp("^"+option+"$")));
  await ui.press(/^morning$/);
  assert.equal(posts.length,1);
  assert.equal(posts[0].vocabularyId, card.id);
  assert.equal(posts[0].correct,false);
  assert.match(ui.text(),/correct answer is .already/i);
  assert.ok(!ui.button(/^already$/));
  await ui.press(/^Next question$/);
  assert.match(ui.text(),/早上/);
  assert.equal(posts.length,1);
});

test("Word Bank saved-word flips and typed recall share the web tone rules, no mastery write", async t => {
  const ui = await screen(t,"vocabulary/word-bank", async (_,opts) => {
    assert.notEqual(opts.method,"POST");
    return response;
  }, native());
  await ui.press(/^Flip cards$/);
  assert.doesNotMatch(ui.text(),/already/);
  await ui.press(/Reveal all/);
  assert.match(ui.text(),/already/);
  await ui.press(/Type Pinyin/);
  const type = value => act(async () => ui.all("input").find(i => i.accessibilityLabel.includes("Type pinyin")).onChangeText(value));
  await type("yi4 jing1");
  await ui.press(/^Check$/);
  assert.match(ui.text(),/Not quite/);
  assert.ok(!ui.button(/Finish drill/));
  await type("yi3 jing1");
  await ui.press(/^Check$/);
  assert.match(ui.text(),/Exact tones/);
  await ui.press(/Finish drill/);
  assert.match(ui.text(),/drill complete/i);
  await ui.press(/Drill saved words again/);
  await type("yijing");
  await ui.press(/^Check$/);
  assert.match(ui.text(),/Right syllables/);
});

test("progress includes retired history, excludes it from due, and links due study to the active scope", async t => {
  const paths = [];
  const ui = await screen(t,"vocabulary/progress", async url => {
    assert.match(url,/history=1/);
    return { ...response, items: [card, fresh, {...card,id:"old",hanzi:"古",archived:true,
      progress:{...card.progress, masteryLevel:5}}] };
  }, native({track:"hsk-2",lesson:"6"}, path=>paths.push(path)));
  assert.match(ui.text(),/2 tracked words/);
  assert.match(ui.text(),/1 due for review/);
  await ui.press(/^Mastered$/);
  assert.match(ui.text(),/古/);
  await ui.press(/^Due$/);
  assert.doesNotMatch(ui.text(),/古/);
  assert.match(ui.text(),/已经/);
  await ui.press(/Review due words/);
  assert.match(paths[0],/track=hsk-2&lesson=6&due=1/);
});

test("a pending bookmark captures the tapped word once without locking card navigation", async t => {
  const receipt = Promise.withResolvers();
  const writes = [];
  let saved = response.savedWords;
  const ui = await screen(t, "(tabs)/vocabulary", async (_, opts) => {
    if (opts.method !== "POST") return { ...response, savedWords: saved };
    writes.push(opts.body);
    await receipt.promise;
    saved = [];
    return { synced: true };
  }, native());
  const remove = ui.button(/^Remove 已经$/);
  await act(async () => { remove.onPress(); remove.onPress(); });
  await ui.press(/^Next flashcard$/);
  assert.match(ui.text(), /早上/);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].word.hanzi, "已经");
  assert.equal(writes[0].action, "remove");
  assert.ok(ui.button(/^Save 早上$/));
  await ui.press(/^Previous flashcard$/);
  await act(async () => receipt.resolve());
  assert.ok(ui.button(/^Save 已经$/));
});

test("a delayed grade cannot advance past a card the learner navigated to", async t => {
  const receipt = Promise.withResolvers();
  const ui = await screen(t, "(tabs)/vocabulary", async (_, opts) => {
    if (opts.method !== "POST") return response;
    await receipt.promise;
    return { operationId: opts.body.operationId, progress: { masteryLevel: 1 } };
  }, native());
  await act(async () => { ui.button(/^Got it$/).onPress(); });
  await ui.press(/^Previous flashcard$/);
  await ui.press(/^Next flashcard$/);
  assert.ok(!ui.button(/^Got it$/));
  await act(async () => receipt.resolve());
  assert.match(ui.text(), /已经/);
  assert.ok(ui.button(/^Got it$/));
});

test("rating storage recovery leaves arrows and signed-in bookmarks available", async t => {
  const mocks = native();
  mocks["@react-native-async-storage/async-storage"].getAllKeys = async () => { throw Error("offline"); };
  const ui = await screen(t, "(tabs)/vocabulary", async () => response, mocks);
  assert.ok(!ui.button(/^Got it$/));
  assert.ok(ui.button(/Retry loading saved answers/));
  await ui.press(/^Next flashcard$/);
  assert.ok(ui.button(/^Save 早上$/));
  await ui.press(/^Previous flashcard$/);
  assert.ok(ui.button(/^Remove 已经$/));
});

test("bookmark is optimistic before the token, survives refetch and rolls back a rejected save without a bank cache", async t => {
  const token = Promise.withResolvers();
  const receipt = Promise.withResolvers();
  let writes = 0;
  let slow = false;
  const ui = await screen(t, "(tabs)/vocabulary", async (_, opts) => {
    if (opts.method !== "POST") return { ...response, savedWords: [] };
    writes++;
    return receipt.promise;
  }, { ...native(), "@/auth/AuthProvider": {
    useMandarioAuth: () => ({ isSignedIn: true, userId: "learner", getToken: async () => slow ? token.promise : "token" }),
  } });
  slow = true;
  await ui.press(/^Save 已经$/);
  const marked = () => ui.all("button").find(b => b.accessibilityLabel === "Remove 已经");
  assert.equal(marked().accessibilityState.selected, true);
  assert.equal(marked().disabled, true);
  assert.equal(writes, 0);
  assert.equal(ui.client.getQueryData(["mobile-word-bank"]), undefined);
  await act(async () => token.resolve("token"));
  await act(async () => ui.client.refetchQueries({ queryKey: ["mobile-vocabulary"] }));
  assert.equal(writes, 1);
  assert.equal(marked().accessibilityState.selected, true);
  await act(async () => receipt.resolve({ synced: false }));
  assert.ok(ui.button(/^Save 已经$/));
  assert.match(ui.text(), /couldn’t confirm/i);
  assert.equal(ui.client.getQueryData(["mobile-word-bank"]), undefined);
});

test("failed removal restores an empty Saved view without undoing a second confirmed bookmark", async t => {
  const removal = Promise.withResolvers();
  const morning = { hanzi: fresh.hanzi, pinyin: fresh.pinyin, meaning: fresh.english };
  let savedWords = response.savedWords;
  const ui = await screen(t, "(tabs)/vocabulary", async (_, opts) => {
    if (opts.method !== "POST") return { ...response, savedWords };
    if (opts.body.action === "remove") return removal.promise;
    savedWords = [morning, ...savedWords];
    return { synced: true };
  }, native({ saved: "1" }));
  ui.client.setQueryData(["mobile-word-bank"], response);
  await ui.press(/^Remove 已经$/);
  assert.match(ui.text(), /No saved words/);
  await ui.press(/^All words$/);
  await ui.press(/^Next flashcard$/);
  await ui.press(/^Save 早上$/);
  assert.ok(ui.button(/^Remove 早上$/));
  await ui.press(/^Saved$/);
  assert.doesNotMatch(ui.text(), /已经/);
  await act(async () => removal.resolve({ synced: false }));
  assert.match(ui.text(), /已经: Couldn’t confirm/);
  assert.deepEqual(ui.client.getQueryData(["mobile-word-bank"]).savedWords, savedWords);
  assert.ok(ui.button(/^Remove 已经$/));
  await ui.press(/^Next flashcard$/);
  assert.ok(ui.button(/^Remove 早上$/));
});

test("late tokens cannot issue a bookmark after the optimistic intent expires", async t => {
  const token = Promise.withResolvers();
  let slow = false;
  let writes = 0;
  const ui = await screen(t, "(tabs)/vocabulary", async (_, opts) => {
    if (opts.method === "POST") writes++;
    return response;
  }, { ...native(), "@/auth/AuthProvider": {
    useMandarioAuth: () => ({ isSignedIn: true, userId: "learner", getToken: async () => slow ? token.promise : "token" }),
  } });
  const original = globalThis.setTimeout;
  let expire;
  t.mock.method(globalThis, "setTimeout", (fn, ms, ...args) => {
    if (ms === 15000) { expire = fn; return; }
    return original(fn, ms, ...args);
  });
  slow = true;
  await ui.press(/^Remove 已经$/);
  await act(async () => expire());
  assert.ok(ui.button(/^Remove 已经$/));
  assert.match(ui.text(), /couldn’t confirm/i);
  await act(async () => token.resolve("late"));
  assert.equal(writes, 0);
});

test("a lost bookmark receipt reconciles server truth without retrying the write", async t => {
  let writes = 0;
  const ui = await screen(t, "(tabs)/vocabulary", async (_, opts) => {
    if (opts.method === "POST") { writes++; throw Error("response lost"); }
    return writes ? { ...response, savedWords: [] } : response;
  }, native());
  await ui.press(/^Remove 已经$/);
  assert.equal(writes, 1);
  assert.ok(ui.button(/^Save 已经$/));
  assert.match(ui.text(), /couldn’t confirm/i);
});

test("Word Bank reflects a pending Studio save without persisting a failed intent", async t => {
  const ui = await screen(t, "vocabulary/word-bank", async () => ({ ...response, savedWords: [] }), native());
  const receipt = Promise.withResolvers();
  const mutation = ui.client.getMutationCache().build(ui.client, {
    mutationKey: savedWords.bookmarkKey,
    mutationFn: () => receipt.promise,
  });
  let settled;
  await act(async () => {
    settled = mutation.execute({ word: response.savedWords[0], remove: false }).catch(() => {});
  });
  assert.match(ui.text(), /已经/);
  assert.deepEqual(ui.client.getQueryData(["mobile-word-bank"]).savedWords, []);
  await act(async () => { receipt.reject(Error("rejected")); await settled; });
  assert.doesNotMatch(ui.text(), /已经/);
  assert.match(ui.text(), /Bookmark words/);
});

for (const reduced of [false, true]) {
  test("visible word collection pages independently, selection returns to unflipped card, reduced " + reduced, async t => {
    const items = Array.from({ length: 25 }, (_, i) => ({
      ...fresh, id: String(i), hanzi: "词" + (i + 1), pinyin: "cí" + (i + 1),
      progress: i < 13 ? { ...card.progress, masteryLevel: i === 12 ? 5 : 0 } : null,
    }));
    const mocks = native();
    mocks["react-native-reanimated"].useReducedMotion = () => reduced;
    const jumps = [];
    mocks["react-native"] = {
      useWindowDimensions: () => ({ width: 320, height: 568, fontScale: 1.6 }),
      ScrollView: ({ ref, children }) => {
        if (ref) ref.current = { scrollTo: args => jumps.push(args) };
        return children;
      },
    };
    const ui = await screen(t, "(tabs)/vocabulary", async (_, opts) => {
      assert.notEqual(opts.method, "POST");
      return { ...response, items };
    }, mocks);
    const rows = () => ui.all("button").filter(b => b.testID?.startsWith("vocabulary-word-"));
    const stage = () => ui.all("view").find(v => v.onAccessibilityTap && v.accessibilityState.selected);
    assert.match(ui.text(), /13 practiced · Select a word to study/);
    assert.match(ui.text(), /Showing 1–12 of 25 words/);
    assert.equal(rows().length, 12);
    assert.equal(rows()[0].accessibilityState.selected, true);
    assert.ok(!ui.button(/^Previous deck page$/));
    await act(async () => stage().onAccessibilityTap());
    await ui.press(/^Next deck page$/);
    assert.match(ui.text(), /Showing 13–24 of 25 words/);
    assert.match(ui.text(), /Page 2 of 3/);
    assert.equal(stage().accessibilityState.expanded, true);
    assert.match(stage().accessibilityLabel, /^词1,/);
    assert.equal(rows().some(row => row.accessibilityState.selected), false);
    await ui.press(/^Next deck page$/);
    assert.match(ui.text(), /Showing 25–25 of 25 words/);
    assert.equal(rows().length, 1);
    assert.ok(!ui.button(/^Next deck page$/));
    await ui.press(/^Previous deck page$/);
    assert.match(rows()[0].accessibilityLabel, /词13, cí13, morning, HSK 2, Mastered, 5 of 5/);
    await ui.press(/^Pinyin: On$/);
    assert.doesNotMatch(rows()[0].accessibilityLabel, /cí13/);
    await ui.press(/^Study word 13,/);
    assert.equal(stage().accessibilityState.expanded, false);
    assert.match(stage().accessibilityLabel, /^词13,/);
    assert.equal(rows()[0].accessibilityState.selected, true);
    assert.deepEqual(jumps, [{ y: 0, animated: !reduced }]);
    await ui.press(/^Previous flashcard$/);
    assert.match(ui.text(), /Page 1 of 3/);
    assert.equal(rows()[11].accessibilityState.selected, true);
    await ui.press(/^New$/);
    assert.match(ui.text(), /0 practiced/);
    assert.match(ui.text(), /Showing 1–12 of 12 words/);
  });
}
