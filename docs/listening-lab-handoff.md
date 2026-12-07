# Listening Lab implementation and rebuild handoff

## Ownership and learner flow

Listening Lab lives inside Mandario HSK at `/learn/hsk/listening`. HSK 1 is the default, and a `track` query selects another published level. An `episode` query selects an episode within that level. Only entries in `lib/listening-curriculum.ts` are playable; authoring files in `content/listening/drafts` are not published content.

Each episode has one complete conversation plus one MP3 for each spoken turn. Learners listen, submit first answers, then review the conversation as audio only, Chinese, Chinese with pinyin, or with English. Logan Laoshi delivers guidance in speech bubbles. Episode prerequisites reference canonical bookshelf lesson slugs; episode content is attached to those lessons during course publishing.

## Files and audio identity

- `content/listening/<episode>.json`: Chinese, pinyin, English, speakers, questions, prerequisite, full `audioKey`, reviewed line `starts`, and `lineAudioKeys`.
- `content/course/<track>/audio-manifest.json`: logical audio keys mapped to published HTTPS URLs.
- `public/audio/<track>/`: local mastered full conversations and independent line MP3s. These files are gitignored.
- `tmp/listening/<episode>.wav`: local source recordings. These are also gitignored.
- `tmp/listening/generation-checkpoint.json`: resumable request history and completed request hashes. This tracks only requests made through this generator, not other usage of the same project.
- `tmp/listening/<episode>-audit.json` and `-alignment.json`: local transcription and reviewed cut-point evidence for this batch.
- `tmp/listening/rejected/`: rejected takes retained for diagnosis; never publish them.

Full-track filenames contain `gem1` and a source hash. Line filenames contain the episode ID, line number and hash of the source/cut range. Existing Azure course recordings are preserved. Do not identify clips solely by filename; the episode JSON plus manifest is the authoritative index.

## Free-tier generation

The Google AI Studio project has no billing enabled. Never enable billing, substitute a paid key, or switch to another provider implicitly. Secrets belong only in the gitignored `.env.local`.

`scripts/generate-listening-pilot.mjs` accepts episode IDs and optionally one of the two approved models, `gemini-3.8-flash-tts` or `gemini-3.8-flash-lite-tts`. Voices are Fola for Lin and Puck for Chen. It generates each complete conversation in one request, waits at least 22 seconds between requests, and caps local request attempts at ten per model per Pacific calendar day. Stop on provider quota errors; the project may have additional usage outside this checkpoint. The second approved model can be used for remaining ungenerated episodes. No automatic paid fallback exists.

Do not split a script into one generation request per line. Generate a full dialogue, then cut its line replays locally. Do not guess turn boundaries from uniform durations or treat pauses as sufficient transcript alignment. This batch used local Whisper transcription with word times, compared against the expected Chinese; it caught an omitted turn in the first fruit-shop take, which was rejected and regenerated.

## Mastering and cutting

Keep the original WAV. Master a full MP3 using ffmpeg loudness normalization (`I=-18:TP=-1.5:LRA=7`), 48 kHz mono and 192 kbps. Use a temporary output and rename only after success. Add the full file to the correct track manifest. Populate the episode's `starts` with reviewed boundaries in seconds, first zero and one boundary per turn.

Run `node scripts/split-listening-audio.mjs <episode-id> ...` after the ready JSON and full recording exist. It resolves the track, validates ranges, creates hashed line files and updates the manifest and `lineAudioKeys`.

Critical regression: trim audio, reset timestamps with `asetpts=PTS-STARTPTS`, then apply fades. Fading on the full-recording timeline previously muted later lines. `tests/listening-line-audio.test.ts` includes an actual ffmpeg synthetic-audio check against that failure. Verify every exported file decodes, contains nonzero audio, and has the intended line before uploading.

## Publishing

Use the separate listening Cloudinary variables: `LISTENING_CLOUDINARY_CLOUD_NAME`, `LISTENING_CLOUDINARY_API_KEY`, and `LISTENING_CLOUDINARY_API_SECRET`. Audio uses Cloudinary's `video` resource type and asset folders `mandario/listening/<track>`. Do not overwrite the main account variables.

1. Publish only listening entries with `npm run course:publish-audio -- --listening --track=hsk-1` (or the corresponding track).
2. Verify all ready episode and line keys resolve to Cloudinary HTTPS URLs.
3. Sync lessons/audio with `npm run course:publish-db -- --track=hsk-1` (or the corresponding track). Scoped `--audio-only --text=<logical-text>` and `--lesson=<slug>` options are also available.
4. Check the signed-in browser: full recording, a late line replay, transcript keyboard selection, completion and reload. A generated file alone is not a finished milestone.

## Per-user storage

Prisma model `ListeningAttempt`, migration `202612060002_listening_attempts`, stores episode/content version, immutable first answers, next question, server-calculated score and completion. `/api/learn/listening` requires login and scopes all writes to the authenticated user. The server serializes retries for an attempt using a PostgreSQL advisory transaction lock. The client queues saves, reports failures and supports retry. Reload resumes the latest matching content version. Profile progress includes completed listening episodes alongside lessons, vocabulary, quizzes and exams.

The UI also supports the existing unconfigured-database fallback. It must not claim account sync when persistence is unavailable.

## Final backup requirement

Do not create the ZIP until the user considers the full listening curriculum finished. Include source WAVs, mastered full MP3s, line MP3s, episode JSON, manifests, a readable level/lesson/title index, and this Markdown handoff. Preserve directory structure. Exclude `.env.local`, API keys, database credentials, learner attempts and other private user data. The user will store that backup in their own cloud storage.

All work here is local unless explicitly deployed. Cloudinary and Postgres publishing does not deploy the application code.

## Phase 1 practice upgrade (2026-12-06)

Listening Check, Guided Review and Speaking Studio are separate activities. All first answers are collected before clues appear. Playback gating counts unique observed ranges (80% minimum); seeking and repeated segments do not fill gaps. Skip is explicit. Browser observations describe playback, not verified attention.

Migration `202612060003_listening_measurement` adds nullable versioned measurements. Historical rows remain unclassified. First answers stay immutable; assisted corrections and speaking participation merge independently and idempotently. Completed checks reopen review and can enter Speaking Studio immediately. Independent scores require normal-speed coverage, no prior attempt, no skip and no early assistance. Local recordings are ephemeral browser blobs, never uploaded or graded. English turn text is the role-play intent fallback.

Offline preflight: `node scripts/validate-listening-draft.mjs content/listening/<episode>.json`. Structural errors fail; length, lexical title overlap and cumulative-vocabulary warnings require author review. Grammar markers and available lesson grammar are evidence aids, not automatic semantic validation. `--strict` also fails actionable warnings. Existing short episodes are preserved for Phase 2 authoring.

Take generation now requires `--revision=<unique-name>`. Preview with `node scripts/generate-listening-pilot.mjs <episode-id> --revision=<name> --dry-run`; this needs no API key, writes no checkpoint, and makes no requests. Real takes go to `tmp/listening/takes/<episode>/<revision>.wav` with a request/hash sidecar. Same revision with changed text is rejected; older WAVs are untouched. The exclusive checkpoint lock prevents concurrent quota writers. If a process crashes, inspect its PID/state before manually removing a stale `.lock`. No generation was performed for this phase.

Phase 2: fill lesson coverage gaps, author longer level-appropriate dialogues and custom intent/transfer cues, review vocabulary/grammar semantically, then approve generation separately. Audio-only completion counts do not imply speaking proficiency.

### Phase 1 verification

- Typecheck and Prisma schema validation passed. Full suite: 189/190 passed; the pre-existing HSK 3 contextual-illustration test still fails on an invalid local image URL. All 22 focused Listening Lab tests passed.
- Additive migration tested in an isolated PostgreSQL schema with a historical attempt fixture, then applied with migration-history checks. Corrected lesson content and versioned attempt metadata read back successfully from the configured database.
- Chrome: verified disabled initial listening gate, explicit skip, all first answers before feedback, assisted classification, account-save confirmation, completed-check reload, direct Speaking Studio access, English intent fallback, Chinese peek, custom transcript selection, and late-line playback.
- Real microphone capture, permission-denial behavior, and mobile/Safari recording still require device verification. The implementation stops tracks/timers and revokes local blob URLs on cleanup; there is no recording upload endpoint.
- Only confirmed question leaks changed: clothes-shop Q1 and introductions Q1. The afternoon-plan and school-call lexical warnings were reviewed and retained because their titles do not reveal the required detail. Episode IDs/audio keys and other question sets are preserved. Longer scripts and missing-lesson coverage remain Phase 2.


## First standalone everyday batch

After Phase 1, the user authorized three new everyday conversations. They are ready HSK 1 episodes 11–13, preserving the original ten positions: Meeting someone new (30.75s), Before a meal (49.66s), and Before going home (51.82s). They each contain four questions and custom role-play intent prompts. All three sources are preserved as `tmp/listening/takes/<episode>/everyday-v1.wav`, with request sidecars and automated audit/alignment/cut evidence. The batch consumed three free-tier requests.

The 3 full recordings and 36 line recordings are in the dedicated listening Cloudinary account; all URLs were checked and the 39 scoped audio rows were verified in Postgres. Standalone episode text remains in the ready JSON/registry, which the Listening Lab and scoring API both use. There is no course lesson to attach these scenes to; `vocabularyThrough` supplies an internal level ceiling while `prerequisite` remains optional. See `docs/listening-everyday-expansion.md` for authoring and release evidence. This did not deploy the application or create the final backup ZIP.

## First HSK 3 pilot

`hsk3-01-weekend-plan` is registered as the first HSK 3 episode: 16 turns, 399 hanzi, 100.63 seconds, five questions and custom role-play intent cues. The final take uses the approved Flash Lite TTS model; the original WAV, request sidecar and local Whisper/cut evidence are in `tmp/listening/takes/hsk3-01-weekend-plan/hsk3-pilot-v3.*`. All 17 full/line audio assets are hosted in the listening Cloudinary account and verified in Postgres, including the linked lesson content. The other nine drafts remain unpublished; this is not completion of the HSK 3 curriculum. See `docs/listening-hsk3-pilot.md` for verification and audio-review limits. The application code is local, not deployed.

## Second HSK 3 scene

`hsk3-02-library-meeting`, **A change of meeting place**, is registered as episode 2 and linked to lesson 2: 16 turns, 397 hanzi, 96.8 seconds, five questions and 16 custom intent cues. One approved free-tier Flash Lite TTS request produced the retained `hsk3-library-v1.wav` source. All 17 audio URLs were uploaded and checked; scoped Postgres readback confirmed audio rows and the lesson attachment. Typecheck and all 200 tests passed. Eight original drafts remain, plus dedicated lesson 3 and lesson 10 scenes. Application code remains local and uncommitted, with no deployment or final curriculum ZIP. See `docs/listening-hsk3-library.md` for evidence.

## Dedicated HSK 3 lesson 3 scene

`hsk3-03-guest-visit`, **Getting ready for guests**, fills the lesson 3 gap and is episode 3: 16 turns, 381 hanzi, 99.72 seconds, five questions and 16 intent cues. Its source is `tmp/listening/takes/hsk3-03-guest-visit/hsk3-guests-v2.wav`; v1 remains preserved after vocabulary revision. All 17 assets and the linked lesson were published and verified. Typecheck and all 201 tests passed. The lesson 4 draft retains its existing `hsk3-03-quiet-practice` identity. Eight original drafts and dedicated lesson 10 coverage remain. See `docs/listening-hsk3-guests.md`. Application code remains local and uncommitted.

## HSK 3 lesson 4 expansion

`hsk3-03-quiet-practice` is now episode 4, **Practising with a friend**: 16 turns, 399 hanzi, 102.97 seconds, five questions and 16 intent cues. 公园 and 手机 have explicit pre-listening glosses. The selected `hsk3-practice-v2.wav` source and superseded first take are preserved. All 17 selected assets and only the linked lesson were published and read back successfully. Typecheck and all 202 tests passed. Seven original drafts and the dedicated lesson 10 gap remain. See `docs/listening-hsk3-practice.md`. Application changes remain local and uncommitted.

## HSK 3 lesson 5

Episode 5, **Changing the plan** (`hsk3-04-feeling-better`), has 16 turns, 382 hanzi and five questions. It uses a changed health state, a duration comparison and a rescheduled walk to practise lesson 5 grammar. The 101.09-second recording came from one approved Flash Lite TTS request. Local Whisper small matched 99.6% of the full script and independently checked the 16 clips. The retained source and audit are under `tmp/listening/takes/hsk3-04-feeling-better/`. The core sequence targets one episode per lesson across all 12 lessons.

## HSK 3 lesson 6

Episode 6, **Just before leaving** (`hsk3-05-missing-key`), links to **Find a way through**. It has 16 turns, 396 hanzi, five questions, and 16 role-play cues. A single Flash Lite TTS take produced the 98.49-second mastered recording. Local faster-whisper small matched 99.0% of the full script and independently transcribed all 16 clips, each with at least 95% normalized character similarity. The source and alignment are under `tmp/listening/takes/hsk3-05-missing-key/`. All 17 Cloudinary URLs returned HTTP 200. Postgres readback confirmed the 17 matching audio records and the lesson attachment.

## HSK 3 lesson 7

Episode 7, **A shirt that fits** (`hsk3-06-shirt-choice`), links to **Choose something that fits**. The 110.89-second shopping dialogue includes 16 turns, 444 hanzi, five questions, 16 role-play cues, and a unique clothing shop header. A single Flash Lite TTS take was audited with local faster-whisper small, which matched 99.2% of the full script after normalizing numerals. All 16 line clips were independently transcribed. Three returned near-homophone substitutions, with the expected lines present and no evidence of clipping or missing turns. All 17 Cloudinary URLs returned HTTP 200, and Postgres readback confirmed the matching audio records and the lesson attachment.

## HSK 3 lesson 8

Episode 8, **A neighbor’s welcome** (`hsk3-07-new-neighbor`), links to **People who make a place**. The 112.50-second dialogue has 16 turns, 459 hanzi, five questions, 16 role-play cues, and a courtyard header. Local faster-whisper small matched 99.7% of the full script and independently checked each clip, with a minimum normalized character similarity of 96.7%. All 17 Cloudinary URLs returned HTTP 200. Postgres readback verified their matching audio records and the lesson attachment.

## HSK 3 lessons 9–12 and curriculum completion

The HSK 3 sequence now has 12 episodes, one per lesson. Episodes 9–12 each include 16 spoken turns, five comprehension questions, 16 role-play cues, and a unique illustrated header.

| Lesson | Episode | Hanzi | Duration | Full-script Whisper similarity |
| --- | --- | ---: | ---: | ---: |
| 9 | Before takeoff | 456 | 105.08s | 99.3% |
| 10 | An afternoon at the festival | 476 | 118.13s | 98.4% |
| 11 | One last rehearsal | 503 | 115.98s | 99.4% |
| 12 | The first evening at home | 483 | 114.28s | 98.8% |

The four Flash Lite source takes and alignments are under `tmp/listening/takes/<episode-id>/hsk3-final-v1.*`. Faster-whisper small independently transcribed all 64 replays. The lowest normalized clip match was 92.9%; differences in the lowest-scoring clips were checked against the full take for homophones and omitted erhua. Automated transcription is evidence of content and cut alignment. The 68 new assets are hosted on Cloudinary. The full suite passed 228 tests, including the one-to-one HSK 3 lesson order and distinct headers for all published Listening Lab episodes.

Final readback verified all 204 Cloudinary audio URLs and matching Postgres audio records, along with all 12 lesson attachments.
