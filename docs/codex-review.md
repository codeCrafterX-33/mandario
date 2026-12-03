# Mandario — Deep Codebase Review for Codex

**Date:** 2026-12-02  
**Scope:** Full-stack audit of database schema, middleware, API routes, Server Actions, exam engine, frontend components, tooling, and repository hygiene.

## 1. Executive Summary & Baseline Verification

Mandario has a strong core domain architecture—especially around exam integrity (`progressRevision` optimistic locking, PostgreSQL partial unique index for active attempts, strict allowlisted exam media paths, and Stripe webhook idempotency). The highest-leverage risks to address before scaling or shipping the `/learn` experience are:

1. **10,667 untracked `.webp` files** sitting under `storage/exams/` without a `.gitignore` rule.
2. **External CDN runtime script injection** (`mp4box`, `lenis`) without Subresource Integrity (SRI) and a hardcoded third-party CloudFront cover image URL.
3. **Exam autosave race condition** in `ExamEngine.tsx` and monolithic client components containing dead code.
4. **Targeted security and validation gaps** in auth redirects, `/api/exam-media` middleware/fallback handling, Clerk webhook deduplication, and Stripe webhook edge cases.

### Baseline Commands
Run these first to establish a green baseline before applying changes:

```bash
npm run db:validate && npm run typecheck && npm test
```

## 2. High-Priority Findings (P1)

### P1.1 — 10,667 Untracked Generated Exam Media Files in Working Tree
- **Files:** `.gitignore`, `storage/exams/`
- **Issue:** `git status --short` shows **10,667 untracked `.webp` files** under `storage/exams/` (`h10901`, `h10902`, etc.), while `.gitignore` does not exclude `storage/exams/`. A single `git add .` will commit over 10,000 generated binary assets into Git history even though production exam images are served from private Cloudinary (`9e693a0`).
- **Fix:** Add `storage/exams/` (or `storage/exams/**/*.webp` and `storage/exams/**/*.mp3`) to `.gitignore`. Remove stale local `.next-stale-*` and `scripts/lib/__pycache__/` artifacts.

### P1.2 — Runtime CDN Script Injection Without SRI
- **File:** `components/hsk/HskNovuExperience.tsx` (lines 94–95, 173–200)
- **Issue:** Dynamically appends `<script>` tags from jsDelivr (`mp4box@0.5.2` and `lenis@1.1.13`) at runtime without `integrity` (SRI) attributes. This creates a supply-chain/XSS risk, breaks strict CSP `script-src` policies, and fails in restricted/offline networks.
- **Fix:** Install `lenis` (and `mp4box` if still required) as npm dependencies and load them via dynamic `import()`, or pin verified SRI hashes (`integrity="sha384-..."`).

### P1.3 — Exam Autosave Concurrency & False Conflict State
- **Files:** `components/exam/ExamEngine.tsx` (lines 267–330, 360–430), `app/exam/[slug]/attempt/actions.ts` (lines 116–274)
- **Issue:** `flushAutosave` and `handleFinalSubmit` increment `nextProgressRevision.current` before awaiting the Server Action and do not serialize overlapping saves. If an earlier in-flight autosave settles after a newer revision, the server rejects it (`accepted: false`) and flips `saveStatus` to `"conflict"` (`ExamEngine.tsx:318`) even when there is no second session.
- **Fix:** Serialize `saveAttemptProgress` calls with an in-flight promise queue (at most one active save + one pending snapshot), and only mark `"conflict"` when `result.progressRevision > lastAcceptedRevision.current`.

### P1.4 — Monolithic Client Components & Dead Code
- **Files:**
  - `components/hsk/HskNovuExperience.tsx` (60.5 KB)
  - `components/exam/ExamEngine.tsx` (48.2 KB)
  - `components/learn/BookShelfHero.tsx` (36.2 KB)
  - `components/learn/LessonStudio.tsx` (33.0 KB)
- **Issue:**
  - `HskNovuExperience.tsx` contains unused imports/types/constants (`ArrowRight`, `HskLevelCard3D`, `HskLevelCard`, `HSK_SHOWCASE_CARDS`) plus a `trackRef`/`trackFillRef` `IntersectionObserver` + drag/drift loop for a carousel track that is no longer rendered in JSX. It also mutates `document.body.classList` globally (`novu-active`, `pre`, `scrolled`, `at-end`, `scene-on`, `video-bg`).
  - `ExamEngine.tsx` mixes server-clock offset math, autosave/recovery state machine, history-back interception, media preloading, and all question/modal UI.
  - `LessonStudio.tsx` bundles 9 interactive sub-components in a single file.
- **Fix:** Delete unused imports and dead carousel refs/loops in `HskNovuExperience.tsx`; extract `useExamAutosave`, `useExamTimer`, and `useExamLeaveGuard` hooks from `ExamEngine.tsx`; split `LessonStudio.tsx` sub-components into `components/learn/steps/`.

## 3. Medium-Priority Findings (P2)

### P2.1 — Backslash Open-Redirect Edge Case
- **File:** `lib/auth-redirect.ts` (lines 1–12)
- **Issue:** `getSafeAuthRedirect()` rejects `!redirectUrl.startsWith("/") || redirectUrl.startsWith("//")`, but allows `/\evil.com`, which browsers normalize to `//evil.com`, as well as control characters.
- **Fix:** Reject backslashes and control characters, and validate via `new URL(redirectUrl, "https://mandario.local")` asserting `parsed.origin === "https://mandario.local"`.

### P2.2 — Exam Media API Middleware, Cloudinary Throw, and Streaming
- **Files:** `middleware.ts` (lines 5–15), `app/api/exam-media/[slug]/[file]/route.ts` (lines 12–54), `lib/exam-cloud-media.ts` (lines 8–15)
- **Issues:**
  1. `/api/exam-media(.*)` is omitted from `isProtectedRoute` in `middleware.ts`; when Clerk is unconfigured (`!isClerkConfigured()`), `auth()` inside the route handler can throw instead of returning middleware's `503`.
  2. `examCloudMediaUrl()` throws an uncaught error (`"Cloudinary exam media configuration missing"`) when `CLOUDINARY_CLOUD_NAME`/`CLOUDINARY_API_SECRET` are unset even if local `storage/exams/` files exist.
  3. Cloudinary proxy hardcodes `"Content-Type": "image/webp"` (line 29), and local file serving reads the full requested range into a `Uint8Array` in memory (lines 48–50) instead of streaming.
- **Fix:** Add `/api/exam-media(.*)` to `isProtectedRoute`, wrap `examCloudMediaUrl()` with graceful local fallback (or `503`), derive `Content-Type` from extension/upstream headers, and stream local `.mp3` byte ranges.

### P2.3 — Hardcoded External CloudFront Asset URL
- **File:** `components/learn/BookShelfHero.tsx` (line 14)
- **Issue:** `COVER_ART_URL` points to an external third-party CloudFront path (`https://d2ol7oe51mr4n9.cloudfront.net/...`), creating a fragile external asset dependency.
- **Fix:** Download and host the cover asset under `public/images/mandario/` and reference the local path.

### P2.4 — Clerk Webhook Missing Deduplication & Soft-Delete Guard
- **File:** `app/api/webhooks/clerk/route.ts` (lines 48–92)
- **Issue:** Unlike Stripe (`StripeEvent`), Clerk webhook deliveries are not deduplicated by `svix-id`. Retries re-run `upsertClerkUserProfile` and `clerkClient().users.getUser(userId)` on `session.created`, and out-of-order `user.updated`/`session.created` events can overwrite a `user.deleted` soft-delete.
- **Fix:** Deduplicate processed `svix-id` headers and guard profile upserts against overwriting soft-deleted (`deletedAt !== null`) accounts.

### P2.5 — Server Actions `allowedOrigins` Single-Host Restriction
- **File:** `next.config.ts` (lines 3–13)
- **Issue:** `getServerActionOrigins()` only allows a single host from `NEXT_PUBLIC_APP_URL` (or `[]`). On Vercel preview or multi-domain deployments where `NEXT_PUBLIC_APP_URL` points to production, Server Actions fail CSRF origin checks.
- **Fix:** Support a comma-separated list of allowed origins and/or include `VERCEL_URL` when present.

### P2.6 — Duplicated Attempt Mutation Logic
- **File:** `app/exam/[slug]/attempt/actions.ts` (lines 116–274)
- **Issue:** `saveAttemptProgress` and `submitAttempt` duplicate ~60 lines of state sanitization, paper section-lock enforcement, scoring, and post-update conflict fallback logic.
- **Fix:** Extract a shared `prepareAttemptMutation()` helper used by both actions.

### P2.7 — Access Policy, Schema Drift & Course Progress Persistence
- **Files:** `lib/course-membership.ts`, `app/admin/users/actions.ts`, `prisma/schema.prisma`, `components/learn/LessonStudio.tsx`
- **Issues:**
  - `canAccessLearningLibrary(userId)` returns `Boolean(userId)` (all signed-in users have full access), making `CourseMembership` and `ExamAccessGrant` writes in `app/admin/users/actions.ts` no-ops at runtime.
  - `StudySession`, `StudyNote`, and `PageView` exist in `prisma/schema.prisma` with no active routes in `app/`.
  - `/learn` course progress is stored only in `localStorage` (`COURSE_PROGRESS_KEY`) and does not sync across devices for signed-in users.
- **Fix:** Decide whether to prune or wire up unused schema models, clarify the access-policy intent in code/docs, and consider persisting `/learn` progress in Postgres for signed-in learners.

### P2.8 — Accessibility Gaps in Modals & Keyboard Navigation
- **Files:** `components/exam/ExamEngine.tsx` (lines 549–586), `components/hsk/HskNovuExperience.tsx` (lines 648–663), `components/learn/BookShelfHero.tsx` (line 557)
- **Issues:**
  - The Submit Exam modal in `ExamEngine.tsx` is a plain `<div>` lacking `role="dialog"`, `aria-modal="true"`, `Escape` dismissal, and focus trap (unlike the native `<dialog>` Leave modal right below it at line 588).
  - Global `Space` key listener in `HskNovuExperience.tsx` calls `e.preventDefault()`, hijacking standard page-down scrolling.
  - Detail modal in `BookShelfHero.tsx` toggles `aria-hidden` imperatively without trapping or restoring focus.
- **Fix:** Convert the Submit Exam modal to native `<dialog>`, remove or scope the global `Space` key hijack, and add focus management to `BookShelfHero`'s detail overlay.

### P2.9 — Documentation Drift & Missing Lint/Integration Tests
- **Files:** `README.md`, `AGENTS.md`, `package.json`, `tests/`
- **Issues:**
  - `README.md` (full access for signed-in users, checkout paused) and `AGENTS.md` (free vs. restricted exam grants) conflict, and neither documents the `/learn` course feature.
  - `package.json` has no `lint` (ESLint) or `format` scripts.
  - `tests/` (27 unit test files) has zero coverage for `app/api/*`, `middleware.ts`, `lib/auth-redirect.ts`, or Server Actions.
- **Fix:** Add ESLint to `package.json`, add unit/integration tests for `auth-redirect`, `/api/exam-media`, and Clerk webhook dedup, and sync `README.md` + `AGENTS.md`.

## 4. Low-Priority Findings (P3)

- **Stripe webhook edge cases (`app/api/webhooks/stripe/route.ts`, lines 27, 77–79):** Split `!signature` (`400`) from `!webhookSecret` (`500`), and preserve the original `cancelledAt` timestamp instead of overwriting it with `new Date()` on every subsequent `customer.subscription.updated` event while `cancel_at_period_end` is true.
- **Admin action validation (`app/admin/actions.ts`, lines 173, 224–238):** Validate `audioUrl` scheme (`https://` or `/api/exam-media/...`) in `createQuestionAction`, and use `deleteMany` + count check in `deleteVocabularyItemAction` to avoid raw Prisma `P2025` errors.
- **Unscoped global CSS & overlapping animation stack:** Over 130 KB of global `.css` files (`hsk-novu.css`, `learn.css`, `hsk-level-page.css`, `site-footer.css`, `litho.css`, `book-shelf.css`) coexist with Tailwind, alongside Three.js + GSAP + Framer Motion + Recharts. Migrate component styles to `.module.css` and verify route-level dynamic imports.
- **Prisma `pg.Pool` tuning (`lib/prismadb.ts`, line 36):** `new PrismaPg({ connectionString })` uses default `pg.Pool` limits (10); tune `max` explicitly for serverless/Neon deployments.
- **Directory organization (`lib/`, `scripts/`):** Group `lib/`'s 50+ flat files into domain folders (`exam/`, `hsk/`, `billing/`, `course/`, `auth/`) and consolidate per-level HSK ingestion scripts under `scripts/`.

## 5. Recommended Codex Execution Checklist

- [ ] **Phase 1 — Hygiene & Guardrails:** Update `.gitignore` for `storage/exams/`, add ESLint script to `package.json`, and run `npm run db:validate && npm run typecheck && npm test`.
- [ ] **Phase 2 — Security & API Hardening:** Harden `lib/auth-redirect.ts`, add `/api/exam-media(.*)` to `middleware.ts`, fix `examCloudMediaUrl()` fallback + streaming in `app/api/exam-media/[slug]/[file]/route.ts`, add `svix-id` dedup to `app/api/webhooks/clerk/route.ts`, and fix Stripe `400`/`cancelledAt` + admin `audioUrl`/`deleteMany`.
- [ ] **Phase 3 — Exam Reliability & A11y:** Serialize autosaves in `ExamEngine.tsx`, extract `prepareAttemptMutation()` in `app/exam/[slug]/attempt/actions.ts`, and convert the Submit Exam modal to native `<dialog>`.
- [ ] **Phase 4 — Frontend Cleanup:** Replace jsDelivr CDN scripts in `HskNovuExperience.tsx` with npm dynamic imports, remove dead carousel code/unused imports, localize `COVER_ART_URL` in `BookShelfHero.tsx`, and split `ExamEngine.tsx` / `LessonStudio.tsx`.
- [ ] **Phase 5 — Tests & Docs:** Add unit tests for `auth-redirect`, `/api/exam-media`, and Clerk webhook dedup; update `README.md` and `AGENTS.md` to reflect `/learn` and current learning-access rules.

## 6. Follow-up implementation — 2026-12-03

The first-wave changes were inspected before further edits. Baseline Prisma validation,
TypeScript checking and all 93 existing tests passed.

Completed the remaining requested work:

- Replaced the bookshelf CloudFront cover with `/images/mandario/learn-study-painting.webp`.
- Replaced HSK runtime CDN script injection with lazy npm imports of the same Lenis and
  MP4Box versions. Existing motion/device gates and media fallbacks remain in place.
- Converted the bookshelf detail overlay to a native modal dialog, with explicit Tab /
  Shift+Tab wrapping, animated Escape dismissal and browser-managed focus restoration.
- Extracted the exam clock into `useExamTimer`; retained the existing autosave state
  machine in the engine. Moved all nine lesson step components into `components/learn/steps/`
  with shared voice and pinyin presentation helpers. Device-only progress is unchanged.
- Added `npm run lint` using Next.js / TypeScript ESLint rules.
- Added 12 route/middleware tests covering exam media authentication, access, local
  fallback, range streaming, missing configuration, upstream failures, Clerk signature
  rejection, successful replay deduplication, failure retry and soft-deleted users.

Verification on Node 22: `npm run db:validate`, `npm run typecheck`, and all **105 tests**
passed. ESLint passed with **0 errors / 27 warnings**. A production build passed in
an isolated temporary copy without Clerk/database configuration; the original build
attempt encountered a shared `.next` cache conflict with the running dev server.
Browser checks verified dialog initial focus, both Tab boundaries, Escape dismissal,
focus restoration and local HSK page loading. API tests mock external services;
real Clerk/Cloudinary delivery and simultaneous webhook races were not exercised.

Deferred schema models, learning-access policy, localStorage progress, local-preview
fallbacks and particle budgets were left unchanged. No deployment was performed.
