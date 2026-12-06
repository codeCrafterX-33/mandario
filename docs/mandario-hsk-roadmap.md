# Mandario HSK Curriculum & Platform Roadmap

Tracked project roadmap for Mandario's independently authored **HSK (1–6)** learning track, audio pipeline, mascot system, and study tools.

---

## Core Rules & Guardrails

- **100% Original Content**: Use HSK proficiency goals, vocabulary, grammar concepts, and everyday situations as a syllabus guide only. Never reproduce textbook pages, illustrations, dialogues, exercises, answer keys, or publisher audio.
- **Preserve Elementary Track**: Keep `content/course/elementary-1/**` and `/audio/course/*.mp3` intact.
- **Cumulative Character Scaffolding**: Every CJK character in `builders`, `exercises`, and `questions` must be taught in `words` or `characters` of Lessons `1..N` (plus character names `林, 安, 高, 明`), enforced by `tests/hsk-course.test.ts`.
- **Official Neural Audio**: Use Azure DragonHD (`zh-CN-Xiaochen:DragonHDLatestNeural` / `zh-CN-Yunfan:DragonHDLatestNeural`) via `scripts/generate-hsk-course-audio.mjs`. Preserve learner pacing (`atempo=0.8`, normalized mono 48 kHz / 192k MP3) and explicit unstretched isolated-pronunciation overrides. Audio lives on Cloudinary; local files remain gitignored.
- **100% Official Syllabus Coverage**: Every completed Mandario HSK level must cover 100% of that level's official vocabulary and grammar syllabus, verified by an automated test in `tests/hsk-course.test.ts`.
- **Site Conventions**: Keep `prefetch={false}` on `<Link>` elements and preserve `isClerkConfigured()` / `isDatabaseConfigured()` local-preview fallbacks.

---

## Milestone Progress

- [x] **Milestone 1 — Foundation & HSK 1 Lessons 1–3**
  - Multi-track `/learn` bookshelf & roadmap (`elementary-1` ↔ `hsk-1`) with track-isolated `findNextChineseLesson`.
  - Original Lessons 1–3: `hsk1-first-connections` (`初次见面`), `hsk1-people-and-places` (`朋友与来历`), `hsk1-cafe-and-numbers` (`点单与数字`).
  - Dual-provider Azure AI Speech / Edge Neural generator (`scripts/generate-hsk-course-audio.mjs`) with `+6.5 dB` normalization and `?v=2` cache-busting in `AudioPromptPlayer.tsx`.
  - Sticky `.learn-voice` audio dock in `components/learn/learn.css`.
  - Animated `LaoshiMascot` (`clap`, `tip`, `strict`) wired into `/learn` completion screens, `LessonStudio` study-controls tip, `/results/[attemptId]`, and `/vocabulary` Quick Quiz.

- [x] **Milestone 2 — HSK 1 Lessons 4–6**
  - Original Lessons 4–6: `hsk1-dates-and-time` (`几点见面`), `hsk1-family-and-age` (`家里几口人`), `hsk1-around-the-neighborhood` (`这儿有商店吗`).
  - 330 normalized Azure AI Speech MP3 clips in `public/audio/hsk-1/` mapped in `content/course/hsk-1/audio-manifest.json`.
  - Verified with `npm run db:validate`, `npm run typecheck`, `npm test` (`113/113`), and `npm run build` (`52/52` static pages).

- [x] **Milestone 3 — HSK 1 Lessons 7–9**
  - `hsk1-shopping-and-fruit` (`买一点儿水果`)
  - `hsk1-skills-and-languages` (`你会说汉语吗`)
  - `hsk1-daily-routine` (`你在做什么呢`)

- [x] **Milestone 4 — HSK 1 Lessons 10–12 (Completes Mandario HSK 1)**
  - `hsk1-weather-and-seasons` (`今天天气怎么样`)
  - `hsk1-getting-around` (`坐出租车去车站`)
  - `hsk1-completed-days` (`昨天我去医院了`)

- [x] **Milestone 5 — Lesson-Ordered `/vocabulary` Decks (Idea #2)**
  - Extended `VocabularyItem` in `prisma/schema.prisma` (`trackId`, `lessonNumber`, `lessonSlug`, `orderIndex`) and added `lib/course-vocabulary.ts`.
  - Synced all HSK 1 & Elementary I lesson words (with DragonHD Cloudinary audio) into Postgres via `npm run course:publish-db`.
  - Added track & lesson-ordered filtering (`/vocabulary?track=hsk-1&lesson=1..12`) in `VocabularyStudio.tsx` and *"Practice these words in Flashcards →"* links at the end of `/learn` lessons (`Challenge.tsx`, `LessonStudio.tsx`).

- [x] **Milestone 6 — 5-Minute Workbook Checkpoints in `/quizzes` (Idea #4)**
  - Authored 3 original 12-question (5-minute) HSK 1 unit checkpoints (`hsk-1-unit-1-checkpoint` L1–4, `hsk-1-unit-2-checkpoint` L5–8, `hsk-1-unit-3-checkpoint` L9–12) in `lib/hsk-unit-checkpoints.ts` backed by DragonHD Cloudinary audio.
  - Synced to Postgres via `scripts/publish-course-content-db.ts` (`syncUnitCheckpoints`), featured in `/quizzes` (`app/quizzes/page.tsx`) with `preview-data.ts` offline fallback, and linked from end-of-unit `/learn` lessons (`Challenge.tsx`).

- [ ] **Milestone 7 — HSK 2–6 Bookshelf & HSK 5–6 Synonym / *缩写* Studio (Ideas #1 & #5)**
  - Keep `/learn` as a clean 2-card entry (**Elementary Comprehensive I** vs. **Mandario HSK**). Once HSK 2+ are added, clicking **Mandario HSK** opens the HSK 1–6 level selector (`/learn?track=hsk`) showing all HSK volumes, which then open each level's 3D bookshelf (`/learn?track=hsk-1`, `hsk-2`, etc.).
  - Add dedicated HSK 5–6 near-synonym (*词语辨析*) and HSK 6 summary (*缩写*) practice.

### Milestone 7A — HSK 2 foundation + Unit 1

- [x] Wire `hsk-2` through learning shelves, track-isolated navigation, lesson decks, audio resolution, generation, and track-scoped publishing.
- [x] Plan 12 original lessons in 3 units. Lessons 1–4 are ready; Lessons 5–12 remain coming soon and have no playable routes.
- [x] Author Unit 1: routines/rest, shared hobbies, family/introductions, study plans. Each lesson has 9 activities, 2 conversations, 4 stroke-practice characters, 4 builders, 6 workbook exercises, and 6 checkpoint questions.
- [x] Check source vocabulary/grammar coverage and record provenance in `content/course/hsk-2/source-checklist.json` and `docs/hsk2-course-source-review.md`. The full **plan** assigns all 150 normalized HSK 2.0 headwords; this is not a claim that Unit 1 teaches the whole level.
- [x] Publish 203 Unit 1 audio clips to Cloudinary and sync 4 lessons, 203 audio records, and 72 lesson-word entries to Postgres (`--track=hsk-2` only).
- [x] Pass db:validate, typecheck, 131/131 release-snapshot tests, and production build (62/62 generated pages). Focused ESLint and whitespace checks pass. Browser check in local-preview mode confirmed HSK 2 level selection → shelf → Lesson 1 → grammar/word activities, and the audio player entered playback. All 198 local MP3s pass ffprobe. Authenticated production flows were not exercised during local verification. The release snapshot excludes unrelated HSK 1 edits.

Illustrated vocabulary: all 15 HSK 2 Lesson 2 cards have pictures on their revealed sides, using 12 original illustrations (3 are reused with context examples). Optimized 640px WebPs total 651,886 bytes (98.1% smaller than the PNGs), hosted on Cloudinary and synced with the lesson. Five additional example-sentence clips bring HSK 2 audio coverage to 203. See `docs/hsk2-vocabulary-illustrations.md` for asset paths, prompts and compression settings.

7A is complete. The next completed slice is recorded below; HSK 1 and Elementary content remain intact.

### Milestone 7B — HSK 2 Unit 2 (completed 2026-12-05)

- [x] Publish Lessons 5–8: Find the way together (`从家到车站`), A weekend away (`去年去过那里`), Choose what suits you (`这个比那个便宜`), and A table for friends (`一起吃晚饭`). Lessons 1–8 are ready; 9–12 remain coming soon.
- [x] Author 65 lesson-word cards, 21 grammar notes, 8 original conversations, 16 stroke-practice characters, 16 builders, 24 workbook exercises and 24 lesson-checkpoint questions. Each lesson has all nine activities. Phonetics tip text matches its recording text exactly.
- [x] Cover directions/distance, experiences/frequency, comparisons/prices, polite ordering, 除了…以外, and repeated measure words/verbs. Validate cumulative HSK 1 + HSK 2 character support in all builders, exercises and checkpoint payloads.
- [x] Illustrate every Unit 2 word card with an example sentence: 13 new original scenes/food studies plus one reused Unit 1 scene. The new 640px quality-84 WebPs total **857,588 bytes**, down **97.73%** from 37,745,914 PNG bytes; each is under 90KB. Cards reveal images on the answer side; recall drills retain their existing behavior.
- [x] Generate learner-paced recordings with isolated 过 / 长 pronunciation overrides; publish all active audio and images to Cloudinary. HSK 2 now has **442** active audio entries (203 retained + 239 new).
- [x] Sync only `hsk-2`: exact database readback matches **8 lessons, 442 audio records, 137 lesson-word entries**. Other tracks retain their existing counts.
- [x] Verify db:validate, typecheck, **134/134 tests**, production build (**66/66** generated pages), focused ESLint and whitespace checks. All 25 HSK 2 illustration URLs and all 442 audio URLs returned HTTP 200 with the expected media types; all 442 active MP3s decoded without errors. Browser/authenticated production flows were not re-exercised for this content-only slice.

7B is complete. Unit 3 and final HSK 2 acceptance checks are recorded below. Deployment remains handled by the existing automatic workflow.

### Milestone 7C — HSK 2 Unit 3 and complete-level checks (completed 2026-12-05)

- [x] Author Lessons 9–12: Look after yourself, When plans change, Gifts & small surprises, and Tell your own story. All **12 lessons** are ready, with track-isolated navigation and lesson-ordered vocabulary decks.
- [x] Add 63 illustrated lesson-word cards with context examples, 21 grammar notes, 8 original conversations, 16 stroke-practice characters, 16 builders, 24 workbook exercises and 24 lesson-checkpoint questions. Each lesson retains all nine activities.
- [x] Enforce **150/150 official HSK 2 headwords** in the taught word cards, the full local vocabulary checklist, and taught grammar explanations with multiple examples. Cumulative character tests cover every builder, exercise, lesson checkpoint and unit-checkpoint payload.
- [x] Add three original **12-question, five-minute HSK 2 unit checkpoints**, each with four listening, four reading and four grammar questions. They appear in `/quizzes` and at the end of Lessons 4, 8 and 12, with independent HSK 2 audio and track-scoped publishing.
- [x] Generate five original illustrations, compressed from 15,800,188 PNG bytes to **410,198 WebP bytes (97.4% smaller)**. All are 640px and under 100KB. Four use quality 84; the classroom uses quality 82 to stay within budget.
- [x] Publish 237 additional learner-paced audio clips and all new images to Cloudinary. HSK 2 now has **679 active audio records**, **12 lessons**, **200 lesson-word entries**, and **3 unit checkpoints / 36 questions** synced to Postgres. Exact readback matches the authored content and published URLs. Other tracks retain their existing counts.
- [x] Correct pronunciation labels for 只 (zhǐ “only” versus zhī for animal counts), neutral 意思 / 眼睛, and isolated 着. Sentence synthesis remains free to apply natural tone changes.
- [x] Pass db:validate, typecheck, **141/141 tests**, focused ESLint, whitespace checks and production build (**70/70** generated pages). All **30** HSK 2 illustration URLs and **679** audio URLs return HTTP 200 with expected media types; all 679 MP3s decode without errors.

HSK 2 is complete. No commit, push or deployment configuration change was made. Authenticated browser flows were not re-exercised; local production-preview startup found no production build ID in the shared `.next` directory. Existing development servers were left untouched. The build itself passed. Next roadmap work is HSK 3; HSK 5–6 specialist studios remain deferred.

### Milestone 7D — HSK 3 foundation and Unit 1 (completed 2026-12-06)

- [x] Add `hsk-3` to the HSK level selector, bookshelf, track-isolated lesson navigation, vocabulary decks, audio resolution/generation and scoped publishing.
- [x] Plan twelve original lessons across three units, assigning 300 normalized level-specific headwords and the reviewed grammar topics. Lessons 1–4 are ready; Lessons 5–12 remain coming soon with no playable routes. Planned coverage is not a full-level completion claim.
- [x] Author A plan worth making, Meet me by the library, A table that welcomes, and Make time for what you love: **97 lesson-word cards**, 17 grammar explanations, eight conversations, 16 writing-character entries, 16 builders, 24 workbook exercises and 24 checkpoint questions, with nine activities per lesson.
- [x] Illustrate all cards with four original contextual scenes and example sentences. Optimized WebPs total **361,708 bytes** (97.2% smaller than PNG originals); each is 640px and below 100KB. See `docs/hsk3-vocabulary-illustrations.md` for prompts and files.
- [x] Generate and publish **316** learner-paced HD audio clips and all four images to Cloudinary; sync four lessons, 316 audio records and 97 vocabulary records to Postgres using only `--track=hsk-3`. Exact content readback matches local files. All 320 unique media URLs return HTTP 200 with expected types; all 316 MP3s decode at 48kHz mono.
- [x] Pass Prisma validation, typecheck, **153/153 tests**, focused ESLint and whitespace checks. An isolated production build generated **73/73** pages without touching the active development cache.

Source provenance and acceptance details: `docs/hsk3-course-source-review.md`. Authenticated browser flows were not re-exercised. No commit, push or deployment configuration change was made; hosted application routes need the normal code release. Next slice: **HSK 3 Unit 2, Lessons 5–8**. HSK 5–6 specialist studios remain deferred.

### Milestone 7E — HSK 3 Unit 2, Lessons 5–8 (completed 2026-12-06)

- [x] Author Feel better day by day, Find a way through, Choose something that fits, and People who make a place. Lessons 1–8 are ready; Lessons 9–12 remain coming soon with no playable routes. Shelves, next-lesson links and vocabulary decks reflect the eight ready lessons.
- [x] Add **116 illustrated word cards**, 22 grammar explanations, eight original conversations, 16 writing entries, 16 builders, 24 workbook exercises and 24 lesson-checkpoint questions. All four lessons have nine activities; assessment characters are cumulatively taught and correct answer positions vary.
- [x] Generate six original friend-based scenes, including two new compositions explicitly using the existing HSK 3 and HSK 4 header faces where they fit. Header stills/videos are unchanged. The six 640px WebPs total **533,020 bytes**, down **97.33%** from PNG originals; every file is below 100KB. References stay in the private Git-excluded folder.
- [x] Publish **357 new recordings** and all six scenes to Cloudinary. Sync only `hsk-3`: **8 lessons, 213 vocabulary records and 673 audio records**. Exact readback matches final local content. All **683 unique media URLs** return HTTP 200 with expected types; all 673 local MP3s decode at 48kHz mono.
- [x] Pass Prisma validation, typecheck, **154/154 tests**, focused ESLint, whitespace checks and an isolated production build (**77/77** pages). The Unit 1 lesson files match the preceding release snapshot byte for byte.

[Release evidence](hsk3-unit2-release.md) and [artwork / exact prompts](hsk3-unit2-illustrations.md) record the details. Authenticated browser flows were not re-exercised. No commit, push or application deployment was performed. Next: **HSK 3 Unit 3, Lessons 9–12**, full-level taught vocabulary/grammar acceptance, and unit checkpoints.

### Milestone 7F — HSK 3 Unit 3 and full-level acceptance (in progress)

Lessons 9–12 and three unit checkpoints are authored. The twelve lessons teach all 300 normalized HSK 2.0 Level 3 headwords, with 352 word records and 65 grammar notes. The 1,083-record audio manifest uses Cloudinary HTTPS URLs. Eight new illustrations are ready locally; their public upload awaits explicit approval after automatic approval review rejected publication of the facial likenesses. Database publication, final release checks and commit/push remain pending. See [current release evidence](hsk3-unit3-release.md).

Units 1–2 were subsequently pushed as `7106065f` through the existing automatic deployment workflow. Earlier milestone entries preserve their pre-push verification state. Hosted deployment has not been independently verified.

### Intentionally Deferred / Excluded
- **Post-Exam "Weak Spot → Exact Lesson" Links (Idea #3)**: Deferred until HSK 1–3 courses have broad coverage to link to.
- **Bulk PDF/DOCX Textbook Extraction (Idea #6)**: Excluded so all Mandario HSK lessons remain 100% independently authored.

---

## Commands Reference (Node `v22.23.2`)

```bash
# Generate normalized Azure DragonHD MP3s for new/updated clips
PATH="/Users/codecrafterx/.nvm/versions/node/v22.23.2/bin:$PATH" \
  node --env-file=.env.local scripts/generate-hsk-course-audio.mjs --track=hsk-1 --provider=azure

# Publish course audio to Cloudinary and sync lessons/audio/vocabulary to Postgres
PATH="/Users/codecrafterx/.nvm/versions/node/v22.23.2/bin:$PATH" npm run course:publish-audio
PATH="/Users/codecrafterx/.nvm/versions/node/v22.23.2/bin:$PATH" npm run course:publish-db

# Full verification suite
PATH="/Users/codecrafterx/.nvm/versions/node/v22.23.2/bin:$PATH" npm run db:validate
PATH="/Users/codecrafterx/.nvm/versions/node/v22.23.2/bin:$PATH" npm run typecheck
PATH="/Users/codecrafterx/.nvm/versions/node/v22.23.2/bin:$PATH" npm test
PATH="/Users/codecrafterx/.nvm/versions/node/v22.23.2/bin:$PATH" npm run build
```
