# Mandario HSK vocabulary repair
2026-12-19 · HSK 2.0 source materials · release patch based on `ba75366536c9`

**111 supplemental vocabulary cards are live with verified, reused recordings.** One is HSK4, 68 are HSK5, and 42 are HSK6. **14 additional cards are prepared, not live.** Their new recordings are stored and work with the updated application, but the current hosted application returns 404 for the new keys. I deliberately left those 14 out of the live database.

## Which gaps closed?

Counts are distinct source **headings covered in this HSK level**, not lesson completions or independent pronunciation sign-offs. “Prepared” includes the 14 non-live cards. The lower-level assignments are preserved: an exact reading already taught in another HSK track was not cloned to inflate totals.

| HSK | Supplied PDF: size | PDF before → live → prepared | PDF still missing live | Repo checklist: size | Checklist before → live → prepared | Checklist still missing live |
|---:|---:|:---|---:|---:|:---|---:|
| 1 | 150 | 148 → 148 → 148 | 2 | 150 | 150 → 150 → 150 | 0 |
| 2 | 149 | 149 → 149 → 149 | 0 | 150 | 150 → 150 → 150 | 0 |
| 3 | 298 | 289 → 289 → 290 | 9 | 300 | 300 → 300 → 300 | 0 |
| 4 | 599 | 584 → 585 → 588 | 14 | 600 | 600 → 600 → 600 | 0 |
| 5 | 388 | 54 → 72 → 81 | 316 | 1,300 | 172 → 240 → 250 | 1,060 |
| 6 | 2,502 | 156 → 187 → 187 | 2,315 | 2,500 | 155 → 197 → 197 | 2,303 |

The supplied HSK5 file has 20 pages and ends at #437 果实: 388 distinct headings. That is not the full 1,300-entry checklist. HSK4 physically omits #677; HSK1–4 are cumulative; HSK6 repeats spellings across readings/senses. PDF and checklist figures overlap and must not be added.

- **51 live cards** have an attested heading in a supplied PDF. That closes **50 same-level PDF gaps**: 乘 is printed in the HSK5 extract but belongs at HSK6 on the repo checklist. **60 further live cards** come only from repo checklist evidence and were not found anywhere in the six PDFs. Sources, pages, aliases, and the exact spoken readings are listed per card.
- I compared the 26 ambiguous checklist-only headwords against the source linked by the repository. Its numbered entries distinguish forms like [切 qiē (#745)](https://www.hanzistroke.com/course/hsk-2-0-level-5/lesson-15) from other meanings. Five available clips had the wrong reading for that numbered entry: 吐、挣、削、撇、晃. Those were not used. This secondary checklist is **not** additional PDF evidence or an official current HSK 3.0 syllabus.
- The attached tables cover **all 2,706 original same-level PDF gaps and all 3,473 original checklist gaps**; each distinguishes still missing, existing elsewhere, live, prepared, and held where applicable. Consult the baseline reading-review table for alternate meanings and readings even on already covered headings.

## Cards and recordings

- Complete hosted level catalogues before → after: HSK1 205→205, HSK2 184→184, HSK3 337→337, HSK4 600→601, HSK5 365→433, HSK6 382→424. Every new live card was returned once with its stable ID, exact Hanzi/pinyin, original English, POS and whole-word recording. All 111 hosted MP3s returned HTTP 200 with the expected full SHA-256 digest. No original learner-facing IDs disappeared from the six level lists, and the six HSK lesson/track deck ID sets were unchanged. A read-only repeat of the insert-only DB sync found zero inserts. There were no updates to existing database rows or learner progress.
- The first synthesis batch contained the 24 genuinely missing recordings reviewed for that batch, in one configured provider request. All 24 were recovered; independent Mandarin recognition matched each whole word. Additional per-syllable pitch and signal checks cleared **14**. The other **10** (动物园、高级、美好、把握、办理、傍晚、宝贝、保险、背景、被子) were withheld for inconclusive tone evidence, not declared wrong. Neither a human native-speaker review nor physical iOS/Android playback is claimed. No second paid batch was sent.
- The 14 stored files passed a read-back hash check, a repeat no-overwrite check and 14 full HTTP 200 audio requests through the updated local application. A production-shaped local preview returned **all 125** prepared entries exactly once in their level and outside lesson/track lists. A signed-in hosted web smoke check found 不好意思 in HSK4 and 锅 guō using HSK5 search. The hosted native **API** checks are not a physical device or installed-app session.
- In 193 PDF-source reuse cases, 51 recordings were cleared and 142 held for insufficient independent evidence. Of 953 checklist-only gap headwords unattested anywhere in the supplied PDFs, 60 yielded new verified cards, 34 had an existing/handled exact reading, 91 still need media review, and 768 had no indexed eligible exact recording. A failed automated recognition/tone test is never by itself a reason to buy another recording. The tables include 103 further original lexical drafts for a later reuse check.

## Release gate

No commit, push, or manual deployment was made for this repair. The separate worktree and exact patch preserve the code. Eight stale web assertions now confirm a track’s exact recording and the application allowlist rather than requiring a duplicate file in each physical storage prefix. Native URL formatting no longer imports the server's full course/supplemental allowlist; the same server allowlist still guards private playback.

- **Passed:** 66 focused web tests, the new native URL-isolation regression, lint (one existing image-warning), Prisma validation, standalone web typecheck, and a clean production build.
- **Still blocking:** full web 631 passed, 2 failed, 2 skipped. The two are the unrelated Time and Dates handoff marker and the separately curated HSK1 minimal-tone pair’s pinned 气 take. The latter requires checking the exact recording pair; it is not an alias for any new supplemental recording. I didn't change either expectation just to make CI green.
- **Native:** 449 tests passed and 31 failed. Main failure groups: 23 fixtures cannot resolve `./course-audio`, 8 fixtures cannot resolve `@/features/learn/DailyIdiom`. The isolated helper itself now passes. Mobile typecheck still reports 79 existing diagnostics in shared listening/course audio imports and their inferred types. These results do not establish a live playback defect.

**Resume:** resolve the independent release gates, refresh main, reapply/check the scoped patch, then rerun web/mobile checks and build. After the authorized main push and Hostinger rollout, confirm a real GET/MP3 digest for all 14 generated routes before applying the explicit generated-only importer. Require zero inserts on a repeat. Only then continue further bounded, reuse-first audio batches. Do not run a broad course publish, modify learner rows, or create duplicate cards as a shortcut.

## Files to open

- `pdf-gap-status.tsv`, `checklist-gap-status.tsv`: the complete source-by-source baseline gaps with current status. `remaining-and-resolved.tsv` additionally includes reading and sense mismatches.
- `verified-media.tsv`: every accepted card and recording, whether live or staged; `generated-batch-1.tsv`: all 24 synthesis outcomes; `next-audio-review.tsv`: reviewed lexical drafts without completed media.
- `existing-recording-review-pdf.tsv`, `existing-recording-review-checklist.tsv`, `numbered-checklist-reading-evidence.tsv`, `unattested-checklist-headwords.tsv`: held evidence, alternate recordings and checklist-only dispositions.
- `README.md`, `pdf-headwords.tsv`, `review.tsv` and `summary.json`: original before-change audit and source fingerprints. `repair-status.json`: machine-readable verified after-counts.
- The repair ZIP also includes the **apply-checked patch**, how to restore it, and separated approved/held original audio from this run. It contains no credentials, signed links, learner records, publisher examples or source PDF pages.
