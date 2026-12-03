# Mandario HSK Curriculum & Platform Roadmap

Tracked project roadmap for Mandario's independently authored **HSK (1–6)** learning track, audio pipeline, mascot system, and study tools.

---

## Core Rules & Guardrails

- **100% Original Content**: Use HSK proficiency goals, vocabulary, grammar concepts, and everyday situations as a syllabus guide only. Never reproduce textbook pages, illustrations, dialogues, exercises, answer keys, or publisher audio.
- **Preserve Elementary Track**: Keep `content/course/elementary-1/**` and `/audio/course/*.mp3` intact.
- **Cumulative Character Scaffolding**: Every CJK character in `builders`, `exercises`, and `questions` must be taught in `words` or `characters` of Lessons `1..N` (plus character names `林, 安, 高, 明`), enforced by `tests/hsk-course.test.ts`.
- **Official Neural Audio**: Generate static mono MP3s (`-8%` rate, `+6.5 dB` + `alimiter` normalized) via Azure AI Speech (`zh-CN-XiaoxiaoNeural` / `zh-CN-YunxiNeural`) using `scripts/generate-hsk-course-audio.mjs`.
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
