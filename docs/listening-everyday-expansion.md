# Everyday Listening expansion

Status: first three standalone HSK 1 episodes are recorded, checked, and published in the local Listening Lab as episodes 11–13. All 39 audio assets are hosted in the dedicated listening account. The existing station dialogue is **A friend is arriving**, not a new episode from this batch.

## First batch

| Scene | Progression | Turns | Hanzi | Actual recording length | Questions | Speaking task |
| --- | --- | ---: | ---: | --- | ---: | --- |
| Meeting someone new | Early HSK 1 | 10 | 93 | 30.75 seconds | 4 | Introduce yourself, negotiate a time, confirm drinks for three people |
| Before a meal | Middle HSK 1 | 12 | 136 | 49.66 seconds | 4 | Invite a friend, revise a quantity and divide cooking tasks |
| Before going home | Later HSK 1 | 14 | 166 | 51.82 seconds | 4 | Explain a problem, distinguish past activities, follow clues and arrange a follow-up |

Measured durations are shorter than the original 40/55/65-second authoring targets. The recordings preserve natural speech and add no padding.

Each script has Chinese, pinyin, English, a custom intent cue for each role-play turn, and four MCQs with evidence-line references. Questions cover concrete details, changes, quantities and final actions. First answers stay separate from guided repair and speaking participation.

## Independent from course navigation, controlled in difficulty

`prerequisite` is optional. Standalone scenes instead declare `vocabularyThrough`, an internal cumulative vocabulary/grammar ceiling. This does not require learners to complete or open that lesson. It prevents independent navigation from becoming uncontrolled difficulty. Existing episode IDs, audio keys and lesson links are preserved.

The player displays “Everyday conversations” and omits the lesson link for a published standalone scene. Drafts stay outside the published registry until audio, alignment and line replay assets are verified.

The current batch uses vocabulary available through HSK 1 lessons 4, 8 and 12. Lexical warnings were reviewed: `饭` is used in the compositional phrase 吃饭; the suggestion particle 吧 appears in the existing lesson 8 dialogue; the final location uses 下面, built from the already taught spatial words. The character-based checker can flag these because it does not parse compounds. The late script avoids the unnecessary conjunction 可是. Closing 见面 is written in full in the early script. Pinyin was generated locally with the installed library and checked for the common readings in these scripts; final audio/text alignment remains mandatory.

## Direction: roughly 30 episodes per level

A working target is 12 core conversations, 12 additional everyday scenes, three short stories and three cumulative reviews per level. This is a content roadmap, not a claim that 90 episodes are authored or published. Existing micro-dialogues can remain warm-ups rather than being counted as full core episodes.

Finish and evaluate the first HSK 1 batch before scaling. HSK 2 scenes should add comparisons, reasons and changes of plan; HSK 3 should add multi-step problems, implicit preferences and short retellings. Keep three to five meaningful questions per episode. Increase listening duration with useful information, not repetitive filler.

## Release gate

1. Review scripts, distractors, pinyin and cumulative grammar.
2. Obtain separate authorization for audio generation. This three-episode batch was explicitly authorized; future batches require their own scoped decision.
3. Use the revisioned take pipeline and actual available free quota. Preserve originals.
4. Check full audio and every turn boundary, then publish full and line audio to the listening account.
5. Add only verified episodes to the ready registry and sync relevant content/audio to Postgres.
6. Check listening, repair, role-play and account resume in the browser.

The user authorized generation after reviewing the drafts. This batch used three free-tier requests; no billing or database schema changes were made. Source WAVs, request hashes, transcription audits and cut evidence are preserved under `tmp/listening/takes`. The 36 clips were checked independently for speech and transcription; short-clip recognition ambiguities were cross-checked with the full-recording transcript.


## Release verification

- All 39 hosted audio URLs returned successfully; the 39 scoped Postgres audio records match the manifest.
- All 36 exported clips decoded, contained speech and were transcribed independently; full-take transcripts were used to resolve short-clip recognition ambiguities. Audits are automated evidence, not a pronunciation rating or a human listening review.
- Chrome verified the standalone label, all three new navigation entries, the first full recording, observed playback coverage unlocking the gate, four-question count and account-save confirmation. The review screen includes every new line replay.
- Typecheck and Prisma schema validation passed. Full test suite: 191/192 passed; the existing HSK 3 contextual-illustration test still fails with an invalid local image URL.
- Application changes are local; Cloudinary audio and Postgres audio records are published. No application deployment was performed. Real microphone/mobile recording verification remains a separate device check.
