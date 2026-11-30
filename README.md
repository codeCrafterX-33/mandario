# Mandario

Comprehensive Mandarin Chinese & HSK (1–6) exam preparation platform built with Next.js 15, Clerk, Stripe, Prisma 7, and Neon Postgres.

## Features
- **Real HSK Mock Exams**: Timed Listening, Reading, Vocabulary, and Grammar exams with `progressRevision` optimistic locking and automatic local recovery.
- **Listening Audio Lab**: Plays hosted audio prompts or falls back to Web Speech API (`zh-CN`) Mandarin synthesis.
- **Interactive Vocabulary Studio**: HSK 1–6 flashcards, pinyin/hanzi toggles, pronunciation, quick quizzes, and mastery tracking.
- **Learning Access**: Signed-in learners can take free exams. Administrators can grant 1, 3, or 6 months of full learning access or grant specific restricted exams. Checkout and subscription resumption are paused.
- **Admin Dashboard**: Manage HSK exams, questions, vocabulary items, learner memberships/grants, and audit logs.

## Approving Learners

Clerk sign-up creates the learner account. The Clerk webhook syncs it to Mandario, and visiting Learning Access after sign-up also syncs the profile. In **Admin → Users & Grants**, open the learner to grant or revoke full access or an individual exam. Full access includes vocabulary. The Audit Logs page records changes.

## Local Development
```bash
cp .env.example .env.local
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

## Verification
```bash
npm run db:validate
npm run typecheck
npm test
```

### Exam retakes

Learners can retake completed exams from the exam detail or results page. Each retake preserves previous attempts/results and starts a new timer, answer set, and question snapshot. The start form uses a server action; viewing or prefetching a page never starts a new timer. Existing learning-access rules still apply. PostgreSQL enforces one in-progress attempt per learner/exam with the partial unique index in `202611300003_exam_retakes`.

For isolated action verification, use Node 22 with `node --import tsx scripts/verify-retakes-local.mjs` and a disposable local database named `mandario_retakes_*` containing the migrations. Authentication is stubbed for this check; it is not a Clerk browser test. To disable retakes later, remove the entry controls and reject additional starts server-side while retaining attempt history. Do not restore the old all-attempt unique index once multiple historical attempts exist.
