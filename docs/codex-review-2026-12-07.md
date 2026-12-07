# Mandario — Comprehensive Project Review (2026-12-07)

**Date:** 2026-12-07  
**Workspace:** `/Users/codecrafterx/Desktop/WEBSITES/Mandario`  
**Stack:** Next.js `15.5.22` · React `19.2.7` · Prisma `7.9.1` (`@prisma/adapter-pg` + Neon Postgres) · Clerk `^7.5.12` · Stripe `^22.3.2` · Three.js `^0.187.0` · GSAP `^3.15.1`

---

## 1. Executive Summary & Baseline Health

| Check | Command | Status | Details |
| :--- | :--- | :--- | :--- |
| **Prisma Schema** | `npm run db:validate` | **PASS** | Schema valid (`20` models, `9` migrations), though raw SQL constraints/indexes have drifted from `prisma/schema.prisma` (see **P0.2**). |
| **TypeScript** | `npm run typecheck` | **PASS** | `0` compiler errors (`@types/react` / `@types/react-dom` are missing from `devDependencies` and resolved transitively). |
| **Unit / Integration Tests** | `npm test` | **PASS** | `202 / 202` passing across `52` test files (`4,116` LOC). Clerk emits `createRouteMatcher` deprecation warnings. |
| **ESLint** | `npm run lint` | **FAIL** | `49` problems (`13` errors, `36` warnings), including `no-explicit-any` in `scripts/` + `tests/`, ARIA role errors, and unignored `tmp/**`. |
| **Git Working Tree** | `git status -sb` | **DIRTY** | `23` modified/deleted tracked files + `9` untracked files across two interleaved HSK 3 workstreams; committed `HEAD` (`cb131519`) has broken local image URLs in `content/course/hsk-3/lessons/lesson-09..12.json`. |
| **Repo Footprint** | `du -sh` | **HEAVY** | `.git` = **1.0 GB**, `storage/` = **2.1 GB** (`1.4 GB` still tracked in Git index), `public/` = **423 MB**, `tmp/` = **1.1 GB**. |

### Content & Curriculum Inventory
- **Courses (`/learn`):** `4` live tracks (`elementary-1` 30 lessons, `hsk-1` 12 lessons, `hsk-2` 12 lessons, `hsk-3` 12 lessons = `66` ready lessons, `15` units, `1,245` word cards, `4,080` course audio clips); `HSK 4–6` queued.
- **Listening Lab (`/learn/hsk/listening`):** `32` published episodes (`13` HSK 1, `15` HSK 2, `4` HSK 3), `320` turn clips (`352` `dialogue:` manifest keys), `107` questions + `7` unpublished HSK 3 drafts in `content/listening/drafts/`.
- **HSK Mock Exams:** `140` imported source papers (`30` H1, `24` H2, `25` H3, `24` H4, `17` H5, `20` H6) = `9,960` questions (Listening + Reading; `0` live papers include Writing).
- **Unit Checkpoints (`/quizzes`):** `9` five-minute checkpoints (`3` each for HSK 1, HSK 2, HSK 3) × `12` questions = `108` questions (`HSK 3` checkpoints not yet synced to Postgres).

---

## 2. Current Working Tree & Uncommitted State (`main`)

**IMPORTANT — Read `git status` before making any edits so uncommitted curriculum/listening work is preserved:**

1. **Workstream A — HSK 3 Unit 3 (`lesson-09..12.json`) & Unit Checkpoints (DB Sync Pending):**
   - Local `content/course/hsk-3/lessons/lesson-09.json` through `lesson-12.json` now have published Cloudinary image URLs (`dt4lwkxz4`), fixing `tests/hsk3-course.test.ts` (which failed on committed `HEAD` `cb131519` due to local `/images/...` paths).
   - **Pending:** Full `npm run course:publish-db -- --track=hsk-3` has **not** been run. Earlier scoped syncs passed `--lesson=...`, which returns early at `scripts/publish-course-content-db.ts:321-325` before `syncAudio()`, `syncVocabulary()`, and `syncUnitCheckpoints()`. When `DATABASE_URL` is configured, `/vocabulary?track=hsk-3&lesson=9..12` currently returns `0` words and `/exam/hsk-3-unit-1..3-checkpoint` links at the end of Lessons 4, 8, and 12 return **404**.
2. **Workstream B — HSK 3 Listening Lab Episodes 1–4 & Nav Updates:**
   - Expanded 16-turn episodes (`hsk3-01-weekend-plan`, `hsk3-02-library-meeting`, `hsk3-03-guest-visit` for Lesson 3, and `hsk3-03-quiet-practice` for Lesson 4) are split, uploaded to the listening Cloudinary account, and registered in `lib/listening-curriculum.ts:71-76`, with UI updates in `app/learn/hsk/listening/page.tsx`, `app/learn/hsk/listening/practice.tsx`, `components/learn/CourseLibraryLanding.tsx`, `components/learn/HskLevelsLanding.tsx`, `components/litho/LithoHeader.tsx`, and `components/site/SiteFooter.tsx`.

---

## 3. Critical Findings (P0 — Fix Immediately)

### P0.1 — Dead `<SiteHeader />` Prop Executes `auth()` + Live Clerk `currentUser()` API Calls on Every Request
- **Files:** `app/layout.tsx:4,28`, `components/site/SiteChrome.tsx:6-31`, `components/site/SiteHeader.tsx:6-10`
- **Issue:** `RootLayout` passes `header={<SiteHeader />}` into `<SiteChrome>`, which **never destructures or renders `header`** (it renders `<LithoHeader />` on lines 19 and 27). Because `SiteHeader` is an async Server Component calling `await auth()` and `await currentUser()`, **every page request site-wide** is forced into dynamic rendering, makes an uncached outbound HTTPS request to Clerk's Backend API (`100–300ms` extra TTFB + Clerk `1,000 req/10s` rate-limit consumption), and streams unused RSC Flight payload.
- **Fix:** Remove `header={<SiteHeader />}` from `app/layout.tsx`, remove `header` from `SiteChromeProps` in `components/site/SiteChrome.tsx`, and delete `components/site/SiteHeader.tsx`.

### P0.2 — Prisma Schema Drift Drops `exam_attempts_one_active_per_exam` on Next `prisma migrate dev` & Blocks HSK 4–6 Goals
- **Files:** `prisma/migrations/202611300003_exam_retakes/migration.sql:2`, `prisma/migrations/202612060001_learning_goal/migration.sql:8`, `prisma/schema.prisma:213-242,420-429`, `app/exam/[slug]/start/actions.ts:24-36`
- **Issue:**
  1. The raw SQL partial unique index `CREATE UNIQUE INDEX "exam_attempts_one_active_per_exam" ON "exam_attempts" ("userId", "examId") WHERE "status" = 'IN_PROGRESS'` is missing from `prisma/schema.prisma`. Running `npm run db:migrate` (`prisma migrate dev`) causes Prisma's diff engine to emit `DROP INDEX "exam_attempts_one_active_per_exam"`, breaking `beginExam`'s `P2002` concurrency guard.
  2. `learning_goals` has a raw SQL constraint `CHECK ("trackId" IN ('elementary-1', 'hsk-1', 'hsk-2', 'hsk-3'))` invisible in `schema.prisma`; adding `hsk-4..6` tracks will pass `parseLearningGoal` and fail in Postgres with constraint error `23514`.
- **Fix:** Declare the partial unique index in `prisma/schema.prisma` using Prisma 7 `partialIndexes` (and add a test asserting it exists in schema/migrations), and relax/drop `learning_goals_trackId_check` via a migration since `parseLearningGoal` validates against `courseTracks`.

### P0.3 — 2.1 GB `storage/exams` Serverless Bundle Bomb + 1.4 GB Tracked in Git Index
- **Files:** `lib/exam-media.ts:22`, `app/api/exam-media/[slug]/[file]/route.ts:82`, `next.config.ts:34-53`, `.gitignore:21-22`
- **Issue:** `resolveExamMedia` constructs `path.join(process.cwd(), "storage", "exams", directory, file)` with dynamic segments passed to `fs.createReadStream`. `next.config.ts` lacks `outputFileTracingExcludes`, causing Next.js NFT to trace `storage/exams/**` (`2.1 GB`) into the `/api/exam-media` serverless function (exceeding Vercel's 250 MB unzipped limit). Additionally, **1,418 binary `.webp`/`.mp3` files (`1.4 GB`) remain tracked in Git** because they were committed before `.gitignore:21-22` was added.
- **Fix:** Add `outputFileTracingExcludes: { "/api/exam-media/[slug]/[file]": ["./storage/exams/**/*"] }` in `next.config.ts`, and untrack `storage/exams` binaries with `git rm --cached -r storage/exams` (preserving local files on disk).

### P0.4 — Cross-Account Course Progress & Saved-Words Contamination on Shared Browsers
- **Files:** `components/learn/LessonStudio.tsx:66,93-111`, `components/learn/CourseRoadmap.tsx:62-103`, `components/learn/steps/WordPocket.tsx:30-50`, `lib/chinese-course-progress.ts:2`
- **Issue:** Browser `localStorage` keys (`mandario:chinese-course:v1`, `mandario:saved-words:v1`) are not scoped by `userId`. When User A signs in, their Postgres stamps are written to `localStorage`. If User A signs out and User B signs in on the same browser, `LessonStudio` reads `localStorage` and `POST`s `{ type: "merge" }` to `/api/learn/progress`, permanently copying User A's progress into User B's Postgres account.
- **Fix:** Scope `localStorage` keys by `userId` (`mandario:chinese-course:v1:${userId ?? "anon"}`) and only merge anonymous progress once when transitioning from anonymous to authenticated.

### P0.5 — Deleted Clerk Accounts & Refunded/Disputed Charges Leave Stripe Subscriptions Billing Indefinitely
- **Files:** `app/api/webhooks/clerk/route.ts:111-124`, `app/api/webhooks/stripe/route.ts:27-87,161-176`
- **Issue:**
  1. Clerk `user.deleted` scrubs PII and sets `deletedAt`, without cancelling active `stripeSubscriptionId`s in Stripe or expiring `CourseMembership` rows—leaving deleted users billed indefinitely.
  2. On `charge.refunded` / `charge.dispute.created`, `expireMembershipForPaymentIntent` marks the DB row `EXPIRED` without cancelling the subscription in Stripe; the next `customer.subscription.updated` or renewal `invoice.paid` webhook sees `subscription.status === "active"` and flips `CourseMembership.status` right back to `ACTIVE`.
- **Fix:** Cancel active Stripe subscriptions (`getStripe().subscriptions.cancel(...)`) and mark memberships `CANCELLED` during `user.deleted` and `charge.dispute.created` (and full-revocation refunds).

### P0.6 — Production Env Check Misses `CLOUDINARY_*` Secrets + Unsynced HSK 3 DB Content
- **Files:** `scripts/check-production-env.mjs:3-12`, `.env.example:1-22`, `lib/exam-cloud-media.ts:11-13`
- **Issue:** `npm run deploy:build` omits `CLOUDINARY_CLOUD_NAME` and `CLOUDINARY_API_SECRET`. Missing either causes `/api/exam-media/[slug]/[file]` to return `503` on 100% of HSK 1–6 mock exams in serverless production. Meanwhile, HSK 3 Unit 3 + Unit Checkpoints remain unsynced to Postgres (Section 2).
- **Fix:** Add `CLOUDINARY_CLOUD_NAME` and `CLOUDINARY_API_SECRET` to `scripts/check-production-env.mjs` and `.env.example`, and run `npm run course:publish-db -- --track=hsk-3`.

---

## 4. High-Priority Findings (P1)

1. **`syncCurrentClerkUser()` on Every Progress Request Exhausts Clerk Rate Limits & Resurrects Soft-Deleted Users (`lib/clerk-user-sync.ts:6-29`, `lib/user-sync.ts:13-24`, `app/api/learn/progress/route.ts:15,49`, `app/api/learn/listening/route.ts:14`, `app/api/vocabulary/progress/route.ts:10`):**
   - Every flashcard answer, lesson step, and listening check calls `currentUser()` (live Clerk API call) + `prismadb.user.upsert(...)` (row write lock, and sets `deletedAt: null` if a deleted user's 60s JWT is still active).
   - **Fix:** Add `ensureAuthenticatedLearner()` using local `await auth()` + `prismadb.user.findUnique({ select: { id: true, deletedAt: true } })`, rejecting if `deletedAt !== null`, and calling `currentUser()` + upsert only when no DB row exists yet. Pass `savedWords` from `LessonStudio` down to `WordPocket` and `Conversation` instead of firing 3 duplicate `GET /api/learn/progress` fetches per lesson.
2. **Broken Local Preview Without `.env.local` (`middleware.ts:31-42`, `app/learn/layout.tsx:10-13`, `app/exam/[slug]/page.tsx:20-31`, `app/profile/page.tsx:19-25`, `app/api/vocabulary/progress/route.ts:9-13`):**
   - Violates `AGENTS.md`: when `!isClerkConfigured()`, `middleware.ts` and `app/learn/layout.tsx` redirect `/learn`, `/vocabulary`, and `/profile` to `/sign-in` (making static preview fallbacks unreachable, while `app/learn/layout.tsx` also drops deep-link URLs by hardcoding `redirect_url=%2Flearn`). Clicking any exam card from `/hsk-exams` or `/quizzes` hits `/exam/[slug]`, which calls `prismadb` and `auth()` without `isDatabaseConfigured()` / `isClerkConfigured()` guards and crashes. `/api/vocabulary/progress` also lacks the `503` env guard.
3. **All-or-Nothing `getAttemptAnswers()` Can Wipe an Entire Exam Submission (`lib/exam-attempt.ts:19-40`, `components/exam/ExamEngine.tsx:933`):**
   - `isAnswerRecord` uses `Object.entries(value).every(...)`. One invalid or `>500`-char entry causes `getAttemptAnswers` to return `{}`, silently discarding all 40–100 valid answers with `accepted: true`.
   - **Fix:** Sanitize entry-by-entry (`Object.fromEntries(Object.entries(value).filter(...))`) and raise the text max length from `500` to `2,000` characters.
4. **Heavy Neon Postgres JSONB Egress Overfetching & Ignored `connect_timeout` (`app/api/exam-media/[slug]/[file]/route.ts:20-27,82`, `app/exam/[slug]/attempt/actions.ts:45-66`, `app/profile/review/page.tsx:19-38`, `lib/prismadb.ts:17-41`):**
   - `/api/exam-media` selects `attempt.questionSnapshot` (`150–300 KB`) on **every image/MP3 request** even though `exam.paperConfig` is already fetched on line 20 (also guard `info.size === 0` before `createReadStream(..., { start: 0, end: -1 })` at line 82).
   - `saveAttemptProgress` fetches *both* `attempt.questionSnapshot` and `exam.questions` on every autosave; `/profile/review` loads all lifetime completed attempts + snapshots + questions with no pagination.
   - `node-postgres` (`pg`) ignores URL `?connect_timeout=15`; pass `{ connectionString, connectionTimeoutMillis: 15_000, idleTimeoutMillis: 30_000, max: 5 }` to `new PrismaPg(...)` in `lib/prismadb.ts`.
5. **Full Course Audio Generation Wipes Listening Lab Manifest Keys (`scripts/generate-hsk-course-audio.mjs:487-500,579-582`):**
   - Running `generate-hsk-course-audio.mjs` without `--text=` initializes `const manifest = {}` and overwrites `audio-manifest.json`, deleting all `dialogue:*` Listening Lab entries. Seed `manifest` with existing `dialogue:*` keys first.
6. **Course Progress Mount Race & Non-Atomic Read-Modify-Write (`components/learn/LessonStudio.tsx:85-111,185-204`, `app/api/learn/progress/route.ts:54,77-122`):**
   - Stamps clicked before initial `GET /api/learn/progress` finishes (`accountSynced === false`) skip `POST` and get overwritten by the stale mount closure; server `type: "step"` and `type: "merge"` perform non-atomic `findUnique` → `upsert` (`2 × N` serial queries on merge) with no body size limit or `try/catch`. Use atomic PostgreSQL array union (`ARRAY(SELECT DISTINCT unnest(...))`), cap body size (64 KB) and saved words per user (2,000), and queue local mutations made before initial `GET` resolves.
7. **~3.1 MB Static Course/Audio JSON + `pinyin-pro` Bundled into Client JS (`components/vocabulary/VocabularyStudio.tsx:14`, `lib/course-vocabulary.ts:1-2`, `lib/chinese-course.ts:1-74`, `lib/course-audio.ts:1-5`, `lib/chinese-tones.ts:1`):**
   - `"use client"` components (`VocabularyStudio`, `ExerciseWorkbook`, `SentenceBuilder`, `PatternPlayground`, `Challenge`, `CourseRoadmap`, `steps/shared.tsx`) import small helpers/constants from modules that top-level import all 66 lesson JSONs (`2.1 MB`), 4 audio manifests (`693 KB`), 32 listening JSONs (`256 KB`), and `pinyin-pro` (`~500 KB`), while `prismadb.courseLesson` and `prismadb.courseAudio` are never read at runtime. Extract client-safe pure helpers/types into zero-JSON modules and guard server registries with `import "server-only"`.
8. **`HskNovuExperience` 1.3 GB Worker Readback, ~464 MB Bitmap Cache & Unmount Leak (`components/hsk/HskNovuExperience.tsx:134-138,405-423,742-746,824-828`):**
   - Worker calls `ctx.getImageData(0, 0, w, h)` (`8.3 MB` per 1080p frame) just to sample two `4px` edge strips; replace with `getImageData(0, 0, 4, h)` + `getImageData(w - 4, 0, 4, h)` (**240× smaller readback**).
   - Reduce `MAX_BITMAP_LRU = 56` (`~464 MB` uncompressed 1080p bitmaps), skip `import("lenis")` when `isPhone()` is true, and fix `if (destroyed) return;` at line 825 (currently calls `startFallbackCapture()`, which runs `startImageBlendPipeline()` and adds `document.body.classList.add("video-bg")` after unmount).
9. **Homepage `innerHTML` Cloning Breaks `<Link>`, React StrictMode & Keyboard A11y (`components/home/MandarioLithoLanding.tsx:28-33,72-101,227-334`):**
   - `strip.innerHTML = original.repeat(4)` strips React event listeners on cloned `<Link>`s (causing full page reloads) and creates 48 tabbable `"go"` links moving off-screen; `SplitText` (`line 75`) never calls `split.revert()` in cleanup. Render marquee clones in JSX with `aria-hidden="true"` and `tabIndex={-1}`.
10. **External User CloudFront URLs, Fake Newsletter Form & 100svh Footer on Exam Attempts (`components/site/SiteFooter.tsx:7-10,111-116,326-355`, `components/site/SiteChrome.tsx:16-31`):**
    - External personal CloudFront assets (`d8j0ntlcm91z4.cloudfront.net/user_38xzZboK...`) are hardcoded in `SiteFooter.tsx`, `site-footer.css:572`, `learn.css:373`, and `book-shelf.css:310`.
    - Footer newsletter form discards submitted emails while showing `"✦ Thanks! You're on the Mandario study dispatch list."`, and social links use `href="#"`.
    - `SiteChrome` renders the full-screen `100svh` video `SiteFooter` on `/exam/[slug]/attempt` and `/admin/*`.

---

## 5. Medium & Low Findings (P2 / P3)

### Copy Compliance (`AGENTS.md`) & Stale Curriculum Strings
- `app/quizzes/page.tsx:45`: Exposes literal backticks `` `/learn` `` in learner copy.
- `components/learn/CourseLibraryLanding.tsx:36,39,79`: States *"HSK 1 & HSK 2 complete"* and *"More levels are coming soon"* (stale now that all 12 HSK 3 lessons are ready, and violates no-coming-soon rule).
- `components/learn/HskLevelsLanding.tsx:107,121,135,169-190`: Uses `"COMING SOON"` and `"QUEUED"`.
- `components/learn/CourseRoadmap.tsx:189,280,303-315` & `content/course/elementary-1/manifest.json:168,228,286,344`: Uses `"MILESTONE"` and `"Planned"`.
- `components/auth/AuthUnavailable.tsx:9`: Mentions `"Clerk configuration"` to learners.
- `components/learn/steps/shared.tsx:57` & `lib/chinese-course.ts:412,426`: Uses TTS/release phrasing (*"Neural Mandarin audio"*, *"12/12 LIVE"*).
- `components/hsk/HskNovuExperience.tsx:1234-1243`: Renders `"PRESS EXAMBAR TO SWITCH"` (template search-and-replace artifact from `"SPACEBAR"`).

### Exam, Vocabulary & Listening Edge Cases
- **Nonstop 60fps RAF in `VocabularyFlashcardCarousel` (`components/vocabulary/VocabularyFlashcardCarousel.tsx:135-142`):** Never pauses when springs settle or `document.hidden` is true; lacks mobile touch-swipe handlers.
- **Exam clock skew & ruby pinyin (`components/exam/ExamEngine.tsx:321,744-753`, `QuestionBody.tsx`, `QuestionOptionText.tsx`):** `getAttemptRecovery` omits `getNowMs()` (defaults to `Date.now()`); `showPinyin` is not passed to `<ruby>` renderers.
- **HSK 5–6 `/ 200` results & pass boundary (`app/results/[attemptId]/page.tsx:68-75,102`):** Regex `/^hsk-[34]-/` omits `hsk-5/6` Listening+Reading papers, and equal-question DB percentage can disagree with equal-section `/ 200` points.
- **Vocabulary & SRS alignment (`lib/course-vocabulary.ts:58`, `VocabularyStudio.tsx:238,339-341,443`, `LearningProgressSummary.tsx:84-86`, `lib/vocabulary-quiz.ts:70,86`):** `elementary-1` words default to `hskLevel: 1`; `HSK 4–6` filter pills return `0` words; clicking a track pill mutates `selectedLevel` to `1`; `/profile` `"Due for review"` has no matching filter in `/vocabulary`; cards show `"Mastered"` at `mastery >= 1` vs `5` on `/profile`; quiz distractors are deterministically identical and alphabetically sorted on every repeat.
- **iOS Safari `LocalRecorder` (`app/learn/hsk/listening/local-recorder.tsx:59-60,101-104`):** Playing `<audio ref={own}>` inside `model.onEnded` triggers iOS WebKit `NotAllowedError` because `own` was not unlocked during the tap gesture; guard `MediaRecorder.isTypeSupported?.(t)`.
- **Forward Listening Lab links (`lib/chinese-course.ts:360-378`):** `lesson.listening` is attached to lessons, but no `/learn/[slug]` UI component links learners from a lesson to its paired Listening Lab episode.

### Security Hardening, Admin, SEO, A11y, Lint & Dead Code
- **Route Handler CSRF & Rate Limiting:** Add `Origin`/`Host` verification (`assertSameOrigin`) to mutating `app/api/**` `POST` routes (especially `/api/profile/subscription/cancel`) and rate-limit Stripe/progress mutations.
- **Clerk v7 & Webhook Race:** Replace deprecated `createRouteMatcher` in `middleware.ts`; close the `findFirst` → `writeAuditLog` TOCTOU window in `app/api/webhooks/clerk/route.ts:54-68` (or mirror `StripeEvent` with a unique `svixId` table).
- **Access-Policy Split-Brain (`lib/learning-access-policy.ts:10-16`, `app/admin/users/[userId]/page.tsx`):** `activeLearningMembershipWhere()` filters `stripe*Id: null`, which would lock out paid Stripe subscribers if wired back into `canAccessLearningLibrary` later; add an admin UI notice that global signed-in access is currently active, and enforce `deletedAt: null`.
- **Admin Pagination & Bounds (`app/admin/vocabulary/page.tsx:9-43`, `app/admin/audit-logs/page.tsx:8-11`, `app/admin/actions.ts:125-128,161-164`, `app/admin/users/page.tsx:36-44`):** Paginate `/admin/vocabulary` and `/admin/audit-logs`, cap `optionC–F` (2,000 chars), `subjects` (≤10 tags), and user search tokens (`.slice(0, 6)`), and include `/learn` + Listening Lab activity in `"Last practice"`.
- **App Router Resilience, Headers & SEO:** Add `app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx`, `app/robots.ts`, `app/sitemap.ts`, `metadataBase`/OpenGraph, `/admin/layout.tsx` `robots: noindex`, global security headers in `next.config.ts` (`Permissions-Policy: camera=(), geolocation=(), microphone=(self)`), and fix duplicate `"· Mandario | Mandario"` titles on `/learn` routes.
- **A11y, ESLint & Cleanup:** Fix all `13` ESLint errors + add `"tmp/**"` to `eslint.config.mjs:5`; replace invalid `aria-pressed` on `role="tab"` with `aria-selected` (`SavedWordsDeck`, `PhoneticsLab`, `WordPocket`); label `VocabularyStudio` search `<input>`; scope `BookShelfHero` `ArrowLeft`/`ArrowRight` listener; fix `< 4.5:1` contrast on `--mute: #77736d`; dispose `hitPlane` in `LithoParticleCanvas.tsx:214-217` and pause WebGL rotation under `prefers-reduced-motion`; remove global `gsap` in `LithoHeader.tsx` and `framer-motion` in `GlowingExamCard.tsx`; prune unused deps (`recharts`, `@stripe/react-stripe-js`, `@stripe/stripe-js`), add `@types/react` + `@types/react-dom`, and remove unused `public/images/mandario/hsk-level-1..6.png` (`7.4 MB`) + dead components (`VolumetricCardCarousel.tsx`, `HskLevelCard3D.tsx`, `SiteHeader.tsx`).
