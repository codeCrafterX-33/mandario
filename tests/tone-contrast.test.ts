import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createToneDrill, tonePairs, toneStorageKey, type ToneDrillView, type ToneRecorder } from "../lib/tone-contrast";

test("each minimal pair uses exact readings, senses and isolated clips from its own Mandario lesson", () => {
  const recordings = new Set<string>();
  const characters = new Set<string>();
  assert.equal(tonePairs.length, 4);
  for (const pair of tonePairs) {
    const base = (s: string) => s.normalize("NFD").replace(/[\u0300\u0304]/g, "");
    assert.equal(base(pair[0].pinyin), base(pair[1].pinyin));
    assert.match(base(pair[0].pinyin), /^[a-z]+$/);
    for (const [index, item] of pair.entries()) {
      assert.equal(item.tone, index === 0 ? 1 : 4);
      assert.ok(item.pinyin.normalize("NFD").includes(index === 0 ? "\u0304" : "\u0300"));
      assert.match(item.hanzi, /^\p{Script=Han}$/u);
      const root = "content/course/" + item.track;
      const lesson = JSON.parse(readFileSync(root + "/lessons/lesson-" + String(item.lesson).padStart(2, "0") + ".json", "utf8"));
      const manifest = JSON.parse(readFileSync(root + "/manifest.json", "utf8"));
      assert.equal(lesson.trackId ?? manifest.courseId, item.track);
      assert.ok(manifest.units.some((unit: { lessons: { slug: string }[] }) =>
        unit.lessons.some(entry => entry.slug === lesson.slug)));
      assert.equal(lesson.number, item.lesson);
      assert.ok([...lesson.words, ...lesson.characters].some(entry =>
        entry.hanzi === item.hanzi && entry.pinyin === item.pinyin && entry.meaning === item.meaning
      ), "Wrong lesson / reading / sense for " + item.hanzi);
      const clips = JSON.parse(readFileSync(root + "/audio-manifest.json", "utf8"));
      assert.equal(item.url, clips["female:" + item.hanzi]);
      assert.match(item.url, /^https:\/\/res\.cloudinary\.com\/\w+\/video\/upload\/v\d+\/mandario\/course-audio\/(?:hsk-[1-6]\/)?[\w-]+\.mp3$/);
      recordings.add(item.url);
      characters.add(item.hanzi);
    }
  }
  assert.equal(recordings.size, 8);
  assert.equal(characters.size, 8);
});

const clips = tonePairs.flat();
function fixture(initial: string | null = null, failStorage = false) {
  let saved = initial;
  const calls: Parameters<ToneRecorder>[] = [];
  let stops = 0;
  let view: ToneDrillView | null = null;
  const drill = createToneDrill({
    read: () => { if (failStorage) throw Error("Blocked"); return saved; },
    save: data => { if (failStorage) throw Error("Blocked"); saved = data; },
    play: (...args) => { calls.push(args); return () => { stops++; }; },
  }, value => { view = value; });
  return { drill, calls, view: () => { assert.ok(view); return view; }, stops: () => stops, saved: () => saved };
}

test("no answer leaks or grading before a full clip; interrupted, failed and late callbacks cannot unlock it", async () => {
  const { drill, calls, view, saved, stops } = fixture();
  await drill.open();
  assert.equal(view().step, 1);
  assert.equal(view().answer, null);
  assert.equal(saved(), null);
  assert.doesNotMatch(JSON.stringify(view()), /[\p{Script=Han}]|\.mp3/u);
  drill.choose(4);
  drill.play();
  drill.interrupt();
  assert.equal(stops(), 1);
  calls[0][1]();
  assert.equal(view().heard, false);
  drill.play();
  calls[1][2]();
  assert.equal(view().error, true);
  drill.choose(1);
  assert.equal(view().answer, null);
  drill.play();
  calls[2][1]();
  assert.equal(view().heard, true);
  assert.equal(view().error, false);
  drill.choose(4);
  const answered = view().answer!;
  assert.equal(answered.choice, 4);
  assert.equal(answered.item.url, calls[2][0]);
  drill.play(1);
  drill.play(4);
  assert.equal(calls[3][0], answered.pair[0].url);
  assert.equal(calls[4][0], answered.pair[1].url);
  calls[3][2]();
  assert.equal(view().error, false);
  drill.next();
  calls[4][1]();
  assert.equal(view().heard, false);
  assert.equal(view().step, 2);
  assert.equal(view().answer, null);
});

test("closing while the very first clip loads preserves its identity, never the ability to guess", async () => {
  const original = fixture();
  await original.drill.open();
  original.drill.play();
  await original.drill.flushed();
  original.drill.close();
  assert.ok(original.saved());
  const restored = fixture(original.saved());
  await restored.drill.open();
  assert.equal(restored.view().heard, false);
  assert.equal(restored.calls.length, 0);
  restored.drill.play();
  assert.equal(restored.calls[0][0], original.calls[0][0]);
});

test("all eight unique prompts; feedback survives a reload and retries do not overwrite first tries", async () => {
  const original = fixture();
  await original.drill.open();
  original.drill.play();
  const first = clips.find(item => item.url === original.calls[0][0])!;
  original.calls[0][1]();
  original.drill.choose(first.tone === 1 ? 4 : 1);
  original.drill.choose(first.tone);
  await original.drill.flushed();
  original.drill.close();
  const { drill, calls, view } = fixture(original.saved());
  await drill.open();
  assert.equal(view().answer!.item.url, first.url);
  assert.equal(view().answer!.correct, false);
  assert.equal(calls.length, 0);
  assert.equal(view().step, 1);
  drill.next();
  const urls = new Set([first.url]);
  for (let i = 1; i < 8; i++) {
    drill.play();
    const [url, done] = calls.at(-1)!;
    urls.add(url);
    done();
    drill.choose(clips.find(item => item.url === url)!.tone);
    assert.equal(view().answer!.correct, true);
    drill.next();
  }
  assert.equal(urls.size, 8);
  assert.deepEqual(view().summary, { first: 7, total: 8, missed: 1, retry: null });
  drill.retry();
  assert.equal(view().reviewing, true);
  assert.equal(view().count, 1);
  assert.equal(view().answer, null);
  drill.play();
  const [url, done] = calls.at(-1)!;
  assert.equal(url, first.url);
  done();
  drill.choose(first.tone);
  drill.next();
  assert.deepEqual(view().summary, { first: 7, total: 8, missed: 1, retry: 1 });
  drill.restart();
  assert.equal(view().step, 1);
  assert.equal(view().count, 8);
  assert.equal(view().heard, false);
  assert.equal(view().summary, null);
});

test("separate account keys; malformed, stale and unavailable storage do not break listening", async () => {
  assert.notEqual(toneStorageKey("one"), toneStorageKey("two"));
  for (const malformed of ["bad json", "null", "{}", '{"order":[0,0,0,0,0,0,0,0],"first":[3]}']) {
    const { drill, view } = fixture(malformed);
    await drill.open();
    assert.equal(view().step, 1);
    assert.equal(view().count, 8);
    assert.equal(view().answer, null);
  }
  const { drill, view, calls } = fixture(null, true);
  await drill.open();
  assert.equal(view().storageError, true);
  drill.play();
  calls[0][1]();
  drill.choose(1);
  await drill.flushed();
  assert.ok(view().answer);
  assert.equal(view().storageError, true);
});

test("a blocked or stale restore never reveals an earlier account's audio or choices", async () => {
  let resolve!: (value: string | null) => void;
  const events: ToneDrillView[] = [];
  const drill = createToneDrill({
    read: () => new Promise<string | null>(done => { resolve = done; }),
    save: () => assert.fail("Unexpected write"),
    play: () => assert.fail("Unexpected autoplay"),
  }, value => events.push(value));
  const opening = drill.open();
  drill.close();
  resolve(null);
  await opening;
  assert.equal(events.length, 0);
});
