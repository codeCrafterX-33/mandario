# Mandario — Project Context & Agent Instructions

Comprehensive Mandarin Chinese & HSK (1–6) exam preparation platform built with **Next.js 15**, **React 19**, **Tailwind CSS**, **Prisma 7** (Neon Postgres), **Clerk**, and **Stripe**.

## Design guide for future UI work

Before writing UI code, read all four global skills in full at `~/.agents/skills/<name>/SKILL.md`. Inspect the target screen, adjacent components and shared tokens. Resolve design conflicts in favor of Mandario's existing brand first, then `impeccable`.

- **`ui-ux-pro-max`** selects style, palette and type pairing only when no design system exists. Mandario already has one. Preserve LITHO Dark, NOVU Stone and Paper & Ink as coordinated themes. Reuse `mobile/src/theme/tokens.ts` and the corresponding web styles. Extend shared scales when necessary. No one-off colors, sizes or fonts.
- **`impeccable`** guides design and implementation of every screen and component. Identify the learner's task and primary action, then establish hierarchy, layout, typography, spacing and copy. Use actual course content and real learner data. Show an honest empty state when data is missing. Never invent progress or use filler text.
- **`animate-expo`** governs all Expo motion, gestures, sheets, transitions and haptics. Check frequency and purpose first. Prefer native behavior, support reduced motion and keep feedback usable without haptics. Distinguish simulator checks from release testing on physical devices.
- **`no-ai-design-slop`** is the final check for each changed screen. Inspect the rendered flow at relevant sizes and states, including long Chinese text, pinyin and scaled type where applicable. Remove redundant decoration, competing actions and generic copy. Correct clipping, contrast and interaction issues, then recheck. Preserve intentional brand features.

Finish with one short note per changed screen naming what `no-ai-design-slop` flagged and what changed. If nothing was flagged, say so. Disclose any unverified states or missing visual checks.

## Stack & Commands
- **Runtime**: Node 22, pinned in `.nvmrc` (run `nvm use`)
- **Dev**: `npm run dev` (runs `scripts/check-local-env.mjs` first; blocks `pk_live_` / `sk_live_` keys in `.env.local`)
- **Verify**:
  - `npm run db:validate`
  - `npm run typecheck`
  - `npm test` (`node --import tsx --test tests/*.test.ts`)
- **Build**: `npm run build` (`prisma generate && next build`); `npm run verify` adds lint, tests, Prisma schema validation, and type checking. `deploy:build` never runs migrations.
- **Mobile (`mobile/`)**:
  - Dev: `cd mobile && npx expo start` (requires `npm run dev` running in repo root; configure `mobile/.env.local` from `mobile/.env.example`)
  - Verify: `npm --prefix mobile run typecheck` and `npm --prefix mobile test`

## Mobile App (`mobile/`)
- **Stack & Isolation**: React Native (**Expo + Expo Router**, TypeScript) for iOS & Android inside `mobile/`. Isolated from root Next.js builds (`mobile/**` is ignored in `eslint.config.mjs` and excluded from root `tsconfig.json`).
- **Backend Mobile API (`app/api/mobile/*`)**: Thin JSON endpoints backed by `lib/mobile-api.ts` and existing `lib/*` domain logic (`bootstrap`, `courses`, `courses/[slug]`, `vocabulary`, `quizzes`, `exams`, `exams/[slug]`, `exams/[slug]/start`, `attempts/[attemptId]`, `results/[attemptId]`, `listening`, `characters`, `quick-review`, `placement`, `revision`, `revision/[slug]`, `profile`, `profile/goal`, `profile/review`, `profile/review/retry`, `study-notes`), alongside existing `/api/learn/*`, `/api/vocabulary/progress`, `/api/study-notes`, and `/api/exam-media/*`. Private routes are protected in `middleware.ts` with Clerk Bearer JWT auth; catalog routes keep preview-mode fallbacks.
- **1:1 Web Design Worlds (`mobile/src/theme/tokens.ts`)**: Mirrors all three web surfaces — **LITHO Dark** (`#120f0b` + dot-grain) on Home, **NOVU Stone** (`#e9e6e1` + `mandario-hsk-orbit.mp4`) on HSK Exams, and **Paper & Ink** (`#faf7f2`, vermilion `#c83e2b`, jade `#24826b`, `Instrument Serif`, `JetBrains Mono`, painted backdrops, `LaoshiMessage`) on Learn, Vocabulary, Character Lab, Listening, Quizzes, Results, and Profile.
- **Key Mobile Modules**: `mobile/app/` (26 screens across 5 adaptive tabs + studios), `mobile/src/auth/AuthProvider.tsx` (`@clerk/clerk-expo` + `expo-secure-store` with Preview Mode fallback), `mobile/src/api/client.ts`, `mobile/src/audio/useMandarioAudio.ts` (`expo-audio` + `zh-CN` `expo-speech` fallback), `mobile/src/features/learn/LessonStepView.tsx`, `mobile/src/features/exam/attemptRecovery.ts`, and `mobile/src/features/characters/StrokeCanvas.tsx`.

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
