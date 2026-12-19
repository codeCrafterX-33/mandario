import assert from "node:assert/strict";
import test from "node:test";
import { buildCourseVocabularyEntries, buildSupplementalVocabularyEntries, buildVocabularyPreviewEntries } from "../lib/course-vocabulary";
import { filterVocabularyEntries } from "../lib/course-vocabulary-filter";
import { parseSupplementalVocabulary, type SupplementalVocabularyItem } from "../lib/supplemental-vocabulary";
import { planSupplementalVocabularyInserts } from "../lib/supplemental-vocabulary-sync";
import { normalizeVocabularyReading } from "../lib/vocabulary-reading";
import { vocabularyDeckWhere } from "../lib/vocabulary-deck-scope";

const first: SupplementalVocabularyItem = {
  hskLevel: 6,
  hanzi: "重",
  pinyin: "chóng",
  english: "again",
  partOfSpeech: "adverb",
  audio: {
    hanzi: "重",
    pinyin: "chóng",
    recording: "https://res.cloudinary.com/dt4lwkxz4/video/upload/v123/mandario/course-audio/fixture.mp3",
    verification: "reused",
  },
};
const alternate = { ...first, pinyin: "zhòng", english: "heavy", partOfSpeech: "adjective", audio: { ...first.audio, pinyin: "zhòng", recording: first.audio.recording.replace("fixture", "fixture-2") } };
const levelScope = { selectedLevel: 6, selectedTrack: "all", selectedLesson: "all", query: "" } as const;

test("pinyin identity retains tones, diaeresis and ambiguous vowel-leading syllable boundaries", () => {
  assert.equal(normalizeVocabularyReading("Nǐ Hǎo"), normalizeVocabularyReading("nǐhǎo"));
  assert.equal(normalizeVocabularyReading("xī ān"), normalizeVocabularyReading("xī’ān"));
  assert.notEqual(normalizeVocabularyReading("xi'an"), normalizeVocabularyReading("xian"));
  assert.notEqual(normalizeVocabularyReading("lǜ"), normalizeVocabularyReading("lù"));
  assert.notEqual(normalizeVocabularyReading("ān"), normalizeVocabularyReading("àn"));
});

test("web DB scopes include unassigned supplemental cards only in level and general views", () => {
  assert.deepEqual(vocabularyDeckWhere({ level: 6 }, null, new Date()), { archivedAt: null, hskLevel: 6 });
  assert.deepEqual(vocabularyDeckWhere({ track: "hsk-6", lesson: 2 }, null, new Date()), { archivedAt: null, trackId: "hsk-6", lessonNumber: 2 });
});

test("only full word, same tone and stable project audio references are accepted", () => {
  assert.deepEqual(parseSupplementalVocabulary([first]), [first]);
  assert.throws(() => parseSupplementalVocabulary([{ ...first, audio: { ...first.audio, pinyin: "chòng" } }]), /reading/);
  assert.throws(() => parseSupplementalVocabulary([{ ...first, audio: { ...first.audio, hanzi: "重重" } }]), /reading/);
  assert.throws(() => buildSupplementalVocabularyEntries(parseSupplementalVocabulary([{ ...first, audio: { ...first.audio, recording: "/api/audio/vocabulary?key=unknown.mp3" } }])), /audio key/);
  assert.throws(() => parseSupplementalVocabulary([{ ...first, audio: { ...first.audio, recording: "https://other.invalid/a.mp3" } }]), /recording/);
  assert.throws(() => parseSupplementalVocabulary([{ ...first, audio: { ...first.audio, recording: first.audio.recording + "?token=private" } }]), /recording/);
  assert.throws(() => parseSupplementalVocabulary([first, { ...first, hskLevel: 4, pinyin: first.pinyin.normalize("NFD") }]), /duplicate/);
  assert.throws(() => parseSupplementalVocabulary([first, { ...alternate, audio: { ...alternate.audio, recording: first.audio.recording } }]), /recording/);
});

test("supplemental cards retain both tones in the level catalogue and do not enter taught decks", () => {
  const cards = buildSupplementalVocabularyEntries([first, alternate]);
  assert.notEqual(cards[0].id, cards[1].id);
  assert.equal(cards[0].id, buildSupplementalVocabularyEntries([{ ...first, hskLevel: 5, pinyin: first.pinyin.normalize("NFD") }])[0].id);
  assert.equal(cards[0].trackId, null);
  assert.equal(cards[0].lessonNumber, null);
  assert.deepEqual(filterVocabularyEntries(cards, levelScope).map(row => row.pinyin), ["chóng", "zhòng"]);
  assert.deepEqual(filterVocabularyEntries(cards, { ...levelScope, selectedTrack: "hsk-6" }), []);
  assert.deepEqual(filterVocabularyEntries(cards, { ...levelScope, selectedLesson: 2 }), []);
  assert.ok(buildCourseVocabularyEntries("hsk-6", 2).every(item => item.lessonNumber === 2 && item.trackId === "hsk-6"));
});

test("already-taught exact-reading cards keep preference and preserve distinct supplemental readings", () => {
  const [alternateCard] = buildSupplementalVocabularyEntries([alternate]);
  const [card] = buildSupplementalVocabularyEntries([first]);
  const taught = { ...alternateCard, id: "course:hsk-6:l2:重", trackId: "hsk-6" as const, lessonNumber: 2 };
  assert.deepEqual(filterVocabularyEntries([taught, alternateCard, card], levelScope).map(row => row.id), [taught.id, card.id]);
});

test("the sync plan inserts a missing card, then becomes a no-op without changing existing IDs", () => {
  const [card] = buildSupplementalVocabularyEntries([first]);
  assert.deepEqual(planSupplementalVocabularyInserts([card], [], []), [card]);
  assert.deepEqual(planSupplementalVocabularyInserts([card], [{ ...card, archivedAt: null }], []), []);
  assert.throws(() => planSupplementalVocabularyInserts([card], [{ ...card, archivedAt: new Date() }], []), /existing record conflicts/);
  assert.throws(() => planSupplementalVocabularyInserts([card], [{ ...card, english: "changed", archivedAt: null }], []), /existing record conflicts/);
  const taught = { ...card, id: "course:hsk-3:l1:重", hskLevel: 3, trackId: "hsk-3" as const, lessonNumber: 1 };
  assert.throws(() => planSupplementalVocabularyInserts([card], [], [taught]), /already covered/);
  assert.throws(() => planSupplementalVocabularyInserts([card], [{ ...taught, archivedAt: null }], []), /already covered/);
});

test("bundled reviewed entries have no same-reading taught duplicates and only appear in broad preview scopes", () => {
  const addon = buildSupplementalVocabularyEntries();
  const taught = buildCourseVocabularyEntries();
  assert.deepEqual(planSupplementalVocabularyInserts(addon, [], taught), addon);
  const catalogue = buildVocabularyPreviewEntries();
  assert.deepEqual(catalogue.slice(taught.length), addon);
  assert.deepEqual(buildVocabularyPreviewEntries("hsk-6", 2), buildCourseVocabularyEntries("hsk-6", 2));
});

test("unrecorded vocabulary can reuse only a full-word recording bound to exactly one reading", async () => {
  const { indexTaughtVocabularyRecordings } = await import("../lib/vocabulary-audio-reading");
  const index = indexTaughtVocabularyRecordings([
    { hanzi: "重", pinyin: "chóng", url: "same-object" },
    { hanzi: "重", pinyin: "zhòng", url: "same-object" },
    { hanzi: "重", pinyin: "zhòng", url: "explicit-zhong4" },
    { hanzi: "重新", pinyin: "chóng xīn", url: "whole-longer-word" },
  ]);
  assert.equal(index.get("重")?.get("chóng"), undefined);
  assert.equal(index.get("重")?.get("zhòng"), "explicit-zhong4");
  assert.equal(index.get("新"), undefined);
  assert.equal(index.get("重新")?.get("chóngxīn"), "whole-longer-word");
});

test("a reused same-origin mini-course recording is confined to a stable path and verified source digest", async () => {
  const { createHash } = await import("node:crypto");
  const { readFileSync } = await import("node:fs");
  const url = "/mini-courses/everyday-chinese-expressions/entries/expressions-sorry-02.mp3";
  const sha256 = createHash("sha256").update(readFileSync("public" + url)).digest("hex");
  const recording = { ...first, hanzi: "不好意思", pinyin: "bù hǎo yì si", audio: { ...first.audio, hanzi: "不好意思", pinyin: "bù hǎo yì si", recording:url, sha256 } };
  assert.doesNotThrow(() => parseSupplementalVocabulary([recording]));
  assert.throws(() => parseSupplementalVocabulary([{ ...first, audio:{...first.audio, recording:url, sha256} }]), /recording reference/);
  assert.throws(() => parseSupplementalVocabulary([{ ...recording, audio:{...recording.audio, sha256:undefined} }]), /recording reference/);
  assert.throws(() => parseSupplementalVocabulary([{ ...recording, audio:{...recording.audio, recording:"/mini-courses/../../secret"} }]), /recording reference/);
  assert.throws(() => parseSupplementalVocabulary([{ ...recording, audio:{...recording.audio, verification:"generated"} }]), /recording reference/);
});

test("a shared object passes a track check only if its exact recording is bound in that track", async () => {
  const { isPublishedCourseAudio } = await import("./course-audio-assertions");
  const { manifestsByTrack } = await import("../lib/course-audio");
  const explicit = manifestsByTrack["hsk-2"]["female:件"];
  assert.ok(isPublishedCourseAudio(explicit, "hsk-2"));
  assert.equal(isPublishedCourseAudio("/api/audio/vocabulary?key=course%2Fhsk-2%2F" + "a".repeat(64) + ".mp3", "hsk-2"), false);
  const foreign = Object.values(manifestsByTrack["hsk-5"]).find(ref => isPublishedCourseAudio(ref, "hsk-5") && !isPublishedCourseAudio(ref,"hsk-2"));
  assert.ok(foreign);
  assert.equal(isPublishedCourseAudio(foreign, "hsk-2"), false);
});

test("syncing existing recordings alone preserves their original order and never selects generated cards", async () => {
  const { supplementalSyncSelection } = await import("../lib/supplemental-vocabulary-sync");
  const middle: SupplementalVocabularyItem = {
    ...alternate, audio: { ...alternate.audio, verification: "generated" },
  };
  const last: SupplementalVocabularyItem = { ...first, hanzi: "雨", pinyin: "yǔ",
    audio: { ...first.audio, hanzi: "雨", pinyin: "yǔ", recording: first.audio.recording.replace("fixture","rain") } };
  const source = [first, middle, last];
  const complete = buildSupplementalVocabularyEntries(source);
  assert.deepEqual(supplementalSyncSelection(complete, source, "reused"), [complete[0], complete[2]]);
  assert.equal(supplementalSyncSelection(complete, source, "reused")[1].orderIndex, 2);
  assert.deepEqual(supplementalSyncSelection(complete, source, "generated"), [complete[1]]);
  assert.deepEqual(supplementalSyncSelection(complete, source), complete);
  assert.throws(() => supplementalSyncSelection(complete, source.slice(0, 2), "reused"), /length/);
});

test("generated media import requires full matching MP3 bytes, not an audio-looking header", async () => {
  const { createHash } = await import("node:crypto");
  const { requireSupplementalMp3Digest } = await import("../lib/supplemental-vocabulary-sync");
  const mp3 = Buffer.concat([Buffer.from("ID3"), Buffer.alloc(120, 7)]);
  const hash = createHash("sha256").update(mp3).digest("hex");
  const respond = (content: Uint8Array<ArrayBuffer>, status = 200, type = "audio/mpeg") =>
    new Response(content, { status, headers: { "content-type": type } });
  await assert.doesNotReject(requireSupplementalMp3Digest(respond(new Uint8Array(mp3)), hash));
  await assert.rejects(requireSupplementalMp3Digest(respond(new Uint8Array(mp3.subarray(0, 100))), hash), /digest/);
  await assert.rejects(requireSupplementalMp3Digest(respond(new Uint8Array(mp3), 206), hash), /complete/);
  await assert.rejects(requireSupplementalMp3Digest(respond(new Uint8Array(mp3), 200, "text/html"), hash), /complete/);
  const entireButNotAudio = new Uint8Array(120).fill(7);
  const matchingButNotAudio = createHash("sha256").update(entireButNotAudio).digest("hex");
  await assert.rejects(requireSupplementalMp3Digest(respond(entireButNotAudio), matchingButNotAudio), /MP3/);
});
