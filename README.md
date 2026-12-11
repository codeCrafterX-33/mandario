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
on pull requests and pushes to `main`, with no production credentials.

`npm run deploy:build` checks production configuration and runs verification.
It builds the app without changing the database. Run it for the release
candidate on staging and smoke-test sign-in, listening, and exam submission.

Production migrations are a separate, deliberate release step. With the
approved production environment loaded for the exact candidate,
`npm run db:deploy` reruns the release checks before applying migrations.
Do not wire this command into pull-request CI or a hosting build. Keep
migrations compatible with the currently deployed app, then publish the
verified release and run a production smoke check.

### Exam retakes

Learners can retake completed exams from the exam detail or results page. Each retake preserves previous attempts/results and starts a new timer, answer set, and question snapshot. The start button opens an exam briefing. For listening papers, audio is prepared before the final start click, and the timed attempt is created only after playback begins. A shared player continues across the transition into the exam. Viewing or prefetching a page never starts a new timer. Every signed-in learner can access each exam. PostgreSQL enforces one in-progress attempt per learner/exam with the partial unique index in `202611300003_exam_retakes`.

For isolated action verification, use Node 22 with `node --import tsx scripts/verify-retakes-local.mjs` and a disposable local database named `mandario_retakes_*` containing the migrations. Authentication is stubbed for this check; it is not a Clerk browser test. To disable retakes later, remove the entry controls and reject additional starts server-side while retaining attempt history. Do not restore the old all-attempt unique index once multiple historical attempts exist.
