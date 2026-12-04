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

Stop after 7A. **7B** authors Unit 2; **7C** authors Unit 3, enforces taught 150/150 coverage plus grammar, and adds three HSK 2 unit checkpoints. HSK 1 and Elementary content remain intact.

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
