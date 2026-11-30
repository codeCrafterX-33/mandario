# H21004 import

This paper is free for signed-in learners. Existing grant rules, paused billing and one-attempt-per-user behavior are unchanged.

## Content and assets

- `content/exams/h21004/paper.json`: 60 source-ordered questions and private answer-key/transcript data. Never place this in `public/` or import it from a client component.
- `storage/exams/h21004/`: extracted WebP question/picture crops and a mono 48 kbps listening MP3. Ship this directory with the Node app (about 10 MB); it is read from disk by the authenticated `/api/exam-media/[slug]/[file]` route.
- Originals remain untouched. The source question PDF also includes transcripts and answers; it must never be linked from the attempt room.
- Source: H21004 question paper, separate answer key and original MP3 supplied by the project owner. Question crops retain printed pinyin; sentence-choice pinyin is included in the option text.

## Timing and scoring

The compressed track is 1579.65 seconds, so the listening period is 1580 seconds. Then 180 seconds of listening-answer transfer/checking and 1320 seconds reading. No additional personal-information period is simulated. Total 3080 seconds (51:20); catalog duration rounds up to 52 minutes.

The server clock and immutable attempt snapshot enforce section editing. Listening answers lock once reading starts; reading media is blocked until reading begins. Audio starts on an explicit Play gesture and synchronizes to elapsed exam time; it does not pause the exam clock. A page refresh requires Play again at the current position. The interface explains this before starting.

The result is raw practice accuracy out of 60 plus section breakdowns, not an official equated/scaled HSK score. Answer keys and transcripts are returned only on owned, completed result/review pages.

## Import and compatibility

1. Run the tracked additive migration `202611300002_hsk_paper` against the intended database only with authorization.
2. `node --import tsx scripts/import-h21004.ts` validates the manifest/assets without database writes.
3. `node --import tsx scripts/import-h21004.ts --apply` imports atomically. An identical re-run is a no-op; conflicting content is rejected.
4. `--apply --refresh-unattempted` permits import corrections only when this paper has zero attempts. It never replaces existing exams or deletes attempts. Existing attempt snapshots remain unchanged.

The migration adds enum F, optional paper configuration, optional presentation metadata and default-empty option F. Legacy array snapshots and text-only exams remain supported. New paper snapshots use an envelope with question data and timing configuration, keeping later catalog edits out of active/completed attempts.

Rollback: leave the additive columns/enum/data intact and revert only the application change after removing the new paper from learner entry points. Do not run older code against this F-choice paper; older code does not understand F or section timing. Do not delete paper data or attempt snapshots as a rollback shortcut. There is no destructive down-migration.

Verification: unit tests cover section boundaries, F mapping/recovery, ordering, scoring and legacy snapshots. Actual local PostgreSQL tests exercised production save/submit/media handlers with test auth stubs; browser tests used real Clerk auth against a disposable database. Browser testing advanced only the disposable attempt's timestamps to reach reading rather than waiting 29 minutes. No real learner attempt was created or changed by those tests.
