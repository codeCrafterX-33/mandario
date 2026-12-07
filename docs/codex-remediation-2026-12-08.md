# Audit remediation status — 2026-12-08

This tracks the December 7 audit against the working tree. Changes are local and uncommitted. Passing source checks do not establish deployed behavior or live database state.

## User decisions

- Preserve authored curriculum, audio manifests, recordings, and all image/video assets and URLs.
- Keep Clerk protection in local development. Do not introduce anonymous learning access.
- Billing remains deferred; retain its code/models without implementing billing changes.
- Remove the inactive newsletter section (done). Keep social icons for future URLs.
- `storage/exams` remains tracked; untracking has not been approved.
- Do not treat local lesson image references as proof of a live-site media problem.

## Completed in the working tree

- Removed unused root SiteHeader path (pre-existing remediation).
- Declared existing active-attempt partial unique index in Prisma schema; temporary and real schemas validated. No database migration executed for this declaration.
- Preserved per-account browser storage keys (pre-existing remediation).
- Account sync uses local identity/deletion checks before Clerk profile fetch; profile updates cannot clear deletion tombstones. Regression tests added.
- Learning access rejects locally deleted accounts.
- Answer sanitization preserves valid entries; targeted audio generation preserves unrelated manifest references. Regression tests added.
- Course progress writes union stamps atomically in PostgreSQL; initial-load stamps are queued; request bodies bounded and saved-word count capped. Live concurrent database execution has not been tested.
- Cross-origin browser mutations rejected on progress/listening/vocabulary/subscription cancellation handlers. Webhook signature verification unchanged.
- HSK worker reads narrow edge strips and prevents fallback restart after unmount. Regression tests added.
- HSK 5–6 listening/reading practice results use existing /200 convention; stored scores unchanged.
- Exam recovery uses server-adjusted time; pinyin toggle reaches native prompt/option ruby. Ruby tests added.
- Homepage marquee copies rendered by React; duplicate links excluded from keyboard/screen-reader navigation; SplitText cleanup added.
- Tab ARIA corrected; vocabulary search labeled; effect cleanup strengthened.
- ESLint errors removed; intentional native image cases documented. Fixed-size avatar/poster components retain original URLs with optimization disabled.
- Pure exercise/types/vocabulary-filter modules extracted from full course registry. Full audio/pinyin bundle separation is NOT complete.
- Autosaves avoid fetching current questions when a valid immutable snapshot exists. Review queue and admin vocabulary/audit lists paginated.
- Admin optional-answer/subject bounds and search-token cap added.
- Error/not-found pages, robots/sitemap, metadata, admin noindex and conservative security headers added.
- Learner copy cleaned; inactive newsletter removed; social icons retained.

## Not completed / needs verification

- P0.2 learning-goal constraint migration exists but deployment/application is unverified.
- P0.3 media tracing exclusion exists; verify deployment media dependencies before any untracking or additional change. No media change authorized.
- P0.5 billing lifecycle work deferred by user.
- P0.6 live course/checkpoint/database reconciliation: do not infer current remote state from local files. Existing production-env changes need full release verification.
- P1 duplicate saved-word requests removed: LessonStudio now owns shared state. Full client audio/pinyin registry separation remains.
- P1 bitmap-cache sizing and phone smooth-scroll optimization remain; preserve media behavior unless separately flagged.
- P1/P2 footer media replacements/dead image deletion are excluded by user. Footer-on-attempt/admin layout and placeholder social icons require respecting chosen product behavior.
- P2 vocabulary due-review route, mastery labels, available-level filters and repeated quiz variation implemented; browser verification remains. Elementary/HSK classification policy remains unchanged.
- P2 flashcard animation now stops when settled/hidden; touch swipe remains.
- P2 Safari comparison playback and recorder capability handling remain.
- P2 lesson-to-Listening-Lab links and admin activity coverage remain.
- Clerk deprecated middleware matcher/resource authorization migration and webhook idempotency race remain.
- Shared/distributed mutation rate limiting remains.
- WebGL hit-plane disposal and bookshelf key scope fixed. Reduced-motion visual behavior, contrast and dependency/dead-code audit remain.
- Production build passed on 2026-12-08 before the latest idle-animation cleanup. Browser/visual/device verification, deployment and migration rollout remain.

## Known validation boundary

The HSK 3 illustration test rejects local source references. The user confirms the live site uses hosted URLs. Keep that test strict and preserve curriculum; this is not evidence of missing hosted media. All other test failures must be investigated independently. See the most recent command outputs for exact totals.

Latest continuation: social placeholders remain by explicit user correction. Media files/URLs remain unchanged. Pagination, due-review, saved-word sharing and pure-helper extraction pass source checks.
