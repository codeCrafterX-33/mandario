# Mandario

Comprehensive Mandarin Chinese & HSK (1–6) exam preparation platform built with Next.js 15, Clerk, Stripe, Prisma 7, and Neon Postgres.

## Features
- **Real HSK Mock Exams**: Timed Listening, Reading, Vocabulary, and Grammar exams with `progressRevision` optimistic locking and automatic local recovery.
- **Listening Audio Lab**: Plays hosted audio prompts or falls back to Web Speech API (`zh-CN`) Mandarin synthesis.
- **Interactive Vocabulary Studio**: HSK 1–6 flashcards, pinyin/hanzi toggles, pronunciation, quick quizzes, and mastery tracking.
- **Beginner Chinese Course (`/learn`)**: Interactive textbook shelf (`BookShelfHero`) and guided lesson studio (`LessonStudio`) with phonetics, word pockets, grammar notes, pattern builders, dialogues, stroke/trace pads, sentence assembly, and situational missions with signed-in progress sync and local recovery. HSK 1–2 have 12 lessons each; HSK 3 has 12 ready lessons with published audio, illustrated vocabulary, and unit checkpoints. See [the HSK roadmap](docs/mandario-hsk-roadmap.md).
- **Learning Access**: Every signed-in learner has full access to all exams, quizzes, and vocabulary practice. Checkout and subscription resumption are paused.
- **Admin Dashboard**: Manage HSK exams, questions, vocabulary items, learner profiles, learner memberships/grants, and audit logs.

## Accounts and Access

Clerk sign-up creates the learner account. The Clerk webhook syncs it to Mandario, and visiting the learner dashboard after sign-up also syncs the profile. Signing in is required to start exams and save progress. Administrators retain the existing membership and individual exam grant controls in **Admin → Users & Grants**. All signed-in learners receive full learning access by default, independently of these records. The Audit Logs page records changes.

## Local Development

Use the Node 22 version pinned in `.nvmrc`. With nvm installed:

```bash
nvm install
nvm use
cp .env.example .env.local
npm ci
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

## Verification and release

`npm run verify` runs lint, tests, Prisma schema validation, the Next.js
production build, and type checking. GitHub Actions runs this same command
on pull requests and pushes to `main` and `codex/mandario-staging`, with no
production credentials or deployment. A separate CI job runs every
`*postgres.test.ts` against disposable socket-only PostgreSQL clusters.

**Staging**: use a staging database, isolated Clerk and Stripe **test** keys
and staging webhooks. With the private media mount set as described below,
run `npm run staging:build`. Smoke-test sign-in, listening (including seeking),
and exam submission on the hosted candidate, including a real phone.

**Production**: `npm run deploy:build` requires live-mode credentials and
builds without changing the database. Only after approval for that exact
candidate, `npm run db:deploy` reruns release checks before applying
migrations. Never run it in PR CI or a hosting build. Keep migrations
compatible with the currently deployed app.

### Private exam recordings and images

The authenticated exam route reads cloud-registered recordings and images through the
existing signed proxy. The remaining media files together are too large for a traced
serverless function; distribute them as a **separate private mount**, not in
`public/`, `.next/static/`, or the function bundle. A release without a
working source for its paper audio and questions is not deployable.

1. From the full release checkout, make a private pack with
   `npm run media:pack -- /private/releases/mandario-recordings-v1` (use a
   new directory with an existing parent). Only registered MP3s and WebPs
   are copied, including retained images for historical attempts. Answer keys
   and PDFs are never copied. Contents are verified against the
   release’s SHA-256 hashes; no files are uploaded.
2. Provision the pack as a read-only volume or protected server directory on
   **each** app instance. Export `MANDARIO_EXAM_MEDIA_ROOT` as its absolute
   root. A full-tree self-host can instead point this at its installed
   `storage/exams`. Provide that same pack at build time for the release
   check; a copy on the build machine alone does not supply the running app.
3. Build using the staging or production command above. With the candidate
   artifact in its runtime environment, run
   `node .next/mandario-private/check-media.mjs --hash`. This portable checker
   needs only Node, the generated files beside it and the private mount.
   `npm start` repeats the presence/size check at startup. If launching a
   traced server directly, copy the entire generated `.next/mandario-private`
   directory with the server and run its checker **before** `node server.js`.
   Smoke-test H10901 audio and the H20901 question 1 image in a signed-in attempt.
4. A function-only host without mounts requires authenticated cloud coverage
   for **all** papers instead. Set `MANDARIO_MEDIA_TARGET=function-only` to
   gate that mode (automatic on Vercel). A local checkout cannot satisfy this
   gate. Cloud entries are inventory-checked, not proof that the upstream is
   online; verify a signed-in cloud-backed paper on the host as well.

When adding or replacing local media, update its byte count and SHA-256 in
`content/exam-local-recordings.json` (audio) or `content/exam-local-images.json`
(WebPs) in the same change. The gate checks both the original paper snapshots
and the exact question presentation learners see. Do not remove an
entry until its paper is retired or has authenticated cloud delivery.

### Exam retakes

Learners can retake completed exams from the exam detail or results page. Each retake preserves previous attempts/results and starts a new timer, answer set, and question snapshot. The start button opens an exam briefing. For listening papers, audio is prepared before the final start click, and the timed attempt is created only after playback begins. A shared player continues across the transition into the exam. Viewing or prefetching a page never starts a new timer. Every signed-in learner can access each exam. PostgreSQL enforces one in-progress attempt per learner/exam with the partial unique index in `202611300003_exam_retakes`.

For isolated action verification, use Node 22 with `node --import tsx scripts/verify-retakes-local.mjs` and a disposable local database named `mandario_retakes_*` containing the migrations. Authentication is stubbed for this check; it is not a Clerk browser test. To disable retakes later, remove the entry controls and reject additional starts server-side while retaining attempt history. Do not restore the old all-attempt unique index once multiple historical attempts exist.
