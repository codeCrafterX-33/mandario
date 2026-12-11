# Mandario — Project Context & Agent Instructions

Comprehensive Mandarin Chinese & HSK (1–6) exam preparation platform built with **Next.js 15**, **React 19**, **Tailwind CSS**, **Prisma 7** (Neon Postgres), **Clerk**, and **Stripe**.

## Stack & Commands
- **Runtime**: Node 22, pinned in `.nvmrc` (run `nvm use`)
- **Dev**: `npm run dev` (runs `scripts/check-local-env.mjs` first; blocks `pk_live_` / `sk_live_` keys in `.env.local`)
- **Verify**:
  - `npm run db:validate`
  - `npm run typecheck`
  - `npm test` (`node --import tsx --test tests/*.test.ts`)
- **Build**: `npm run build` (`prisma generate && next build`); `npm run verify` adds lint, tests, Prisma schema validation, and type checking. `deploy:build` never runs migrations.

## Architecture & Key Routes
- **Root Layout & Chrome**: `app/layout.tsx` configures `Instrument_Serif`, `JetBrains_Mono`, and `ClerkProvider` (conditionally enabled via `isClerkConfigured()` in `lib/env-flags.ts`, so local preview works without Clerk keys).
  - `components/site/SiteChrome.tsx` renders `components/litho/LithoHeader.tsx` across the site, using full-bleed dark/immersive layouts without the standard light `SiteFooter` on `/`, `/hsk-exams`, and `/hsk-exams/[category]`, and the `bg-paper text-ink` + `SiteFooter` layout on other routes.
- **Homepage (`/`)**: `components/home/MandarioLithoLanding.tsx` + `components/home/litho.css` — dark `#120f0b` LITHO-inspired Three.js + GSAP WebGL particle morphing experience.
  - **Performance note**: Particles were intentionally optimized (~10,000 desktop / ~3,500 mobile, 220 dust points, `powerPreference: "low-power"`, CSS dot grain instead of a GPU shader pass) to avoid high GPU/fan load on laptops (e.g., M1 Max). Keep particle/shader cost low if editing.
- **HSK Exams (`/hsk-exams`, `/hsk-exams/[category]`)**: `components/hsk/HskNovuExperience.tsx` + `components/hsk/hsk-novu.css`, `HskDepthExplorer.tsx`, `HskExamDeckCard.tsx`, `HskLevelCard3D.tsx`, `HskLevelArt.tsx`.
  - Uses `public/videos/mandario-hsk-orbit.mp4` (1080p, 24fps, H.264, `6.50s` trimmed hero video) and `public/images/mandario/` stills.
- **Vocabulary (`/vocabulary`), Quizzes (`/quizzes`) & Beginner Course (`/learn`)**: `components/vocabulary/VocabularyStudio.tsx` + `vocab-deck.css`, `app/quizzes/page.tsx`, and `components/learn/` (`BookShelfHero.tsx`, `LessonStudio.tsx`, `CourseRoadmap.tsx`) backed by `lib/chinese-course.ts` and `lib/chinese-course-progress.ts`.
- **Exam Engine & Attempts (`/exam/[slug]`, `/results/[attemptId]`)**:
  - `components/exam/ExamEngine.tsx`, `AudioPromptPlayer.tsx` (hosted audio with Web Speech API `zh-CN` fallback).
  - Optimistic concurrency (`progressRevision`) and local recovery in `lib/exam-attempt.ts`, `lib/exam-attempt-storage.ts`, `lib/exam-submission.ts`, `lib/exam-finalization.ts`, `lib/exam-scoring.ts`.
- **Access, Membership & Admin (`/membership`, `/profile`, `/admin`)**:
  - Prisma models: `User`, `CourseMembership`, `StudySession`, `StudyNote`, `ExamCategory`, `Exam`, `Question`, `ExamAttempt`, `VocabularyItem`, `VocabularyProgress`, `PageView`, `AuditLog`, `StripeEvent`, `ExamAccessGrant`.
  - `/membership` includes the interactive 3D volumetric card carousel showcase alongside `Monthly`, `3-Month`, and `6-Month` plans.
  - Note: Every signed-in learner currently receives full learning access via `canAccessLearningLibrary()` in `lib/course-membership.ts`; checkout and subscription resumption are paused while admin membership/grant controls remain available in `/admin/users` (`lib/learning-access-policy.ts`, `lib/membership-checkout.ts`, `lib/monthly-subscription.ts`).

## Conventions & Notes
- Always preserve `isClerkConfigured()` / `isDatabaseConfigured()` graceful fallbacks so local UI preview works even without `.env.local`.
- Do not commit `.env.local` or live Clerk/Stripe keys.
- Run `npm run typecheck` and `npm test` after code changes.
- All user-facing UI copy must be polished, learner-focused, and production-ready (never mention internal tools, TTS/API vendor names like Azure/Kokoro, or development/milestone phrasing).
- **Post-Milestone Publishing**: After completing every course/content milestone, upload all newly generated audio clips to Cloudinary (`npm run course:publish-audio`) and rewrite the audio manifest to Cloudinary HTTPS URLs, then sync both the updated lessons and audio records to Postgres (`npm run course:publish-db`) before considering the milestone done (while preserving static fallbacks when `isDatabaseConfigured()` is false).
