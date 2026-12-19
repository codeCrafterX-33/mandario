# HSK supplemental catalogue release progress

## First rollout, verified live 2026-12-19

Main fast-forward: `4fe54d423584b0449d77748844e50c325bdccc7d`. The Time and Dates handoff, curated tone-test provenance, and shared mobile release fixes are separate preceding commits. Local web verify (635 ordinary tests plus two separately enabled Postgres tests), mobile typecheck and 482 mobile tests passed. [GitHub web and Postgres CI](https://github.com/codeCrafterX-33/mandario/actions/runs/50503816131) and [mobile CI](https://github.com/codeCrafterX-33/mandario/actions/runs/50503816082) passed on this SHA.

Hostinger was not deployed manually. The automatic rollout is verified by its 14 new allowlist routes switching from 404 to HTTP 200 with full approved MP3 bytes. The provider dashboard did not expose a second independent deployed-SHA receipt. Exactly 14 new generated cards were inserted after playback passed; a repeat planned zero inserts. All 125 supplemental entries (111 reuse, 14 generated) were verified in real hosted API level views with matching audio SHA-256, no lesson assignments and no lost prior cards. All six taught track/lesson-card identity sets and ordering matched the saved pre-release catalogue.

| HSK | Live level cards | Supplied PDF headings covered | Repo checklist headings covered |
|---:|---:|---:|---:|
| 1 | 205 | 148/150 | 150/150 |
| 2 | 184 | 149/149 | 150/150 |
| 3 | 338 | 290/298 | 300/300 |
| 4 | 604 | 588/599 | 600/600 |
| 5 | 443 | 81/388 | 250/1,300 |
| 6 | 424 | 187/2,502 | 197/2,500 |

HSK5 PDF coverage is only the supplied 20-page fragment. A PDF-attested card attached at its canonical checklist level is not counted as coverage of a differently numbered PDF. Keep the [before-change audit](README.md) and [initial staged repair](FIX-REPORT.md) as historical snapshots.

## Second batch, verified staged catalogue and media

This release adds 19 prepared supplemental entries: six and seven reviewed existing recordings at HSK5 and HSK6, plus four and two new verified recordings at HSK5 and HSK6. All reused clips are exact published matches to the old source request and recording, not duplicate synthesis. Of 24 new recordings returned in one bounded request, six passed both independent whole-word recognition and tone/signal review. Eighteen are held and are not included. The six verified files were published privately by digest and read back. No new database rows are implied until the deployed routes and insert-only sync are verified.

See `verified-pdf-reuse-batch-2.tsv` for PDF pages, production recordings and checksums, and `generated-batch-2.tsv` for all newly generated clips including reasons for holds. The allowed 144-entry preview (not a final coverage claim) reaches PDF counts 148/149/290/588/89/195, and checklist counts 150/150/300/600/260/206. No teacher's examples, prose, recordings, or PDF pages are copied. No physical mobile device or new signed-in web session is claimed for these batches.

## Second rollout, verified live 2026-12-19

Main fast-forward: `48298cfc9fdc45683d6eaa54fa6ac8ca723042f3`. [GitHub web and Postgres CI](https://github.com/codeCrafterX-33/mandario/actions/runs/50505298605) and [mobile CI](https://github.com/codeCrafterX-33/mandario/actions/runs/50505298601) passed on this commit. All 19 additions resolved to their full MP3 bytes before the insert-only release; a repeat planned zero changes across 144 reviewed cards. All 144 were present in the hosted catalogues by exact stable identity and level, with 144 matching recording checksums and unchanged track/lesson sets.

## Third pilot, staged catalogue and media

The project's supported male Azure voice and its existing temperature control were tested in one bounded eight-word batch after the second rollout. All eight audio clips arrived, but only 病毒 bìng dú met the existing exact pronunciation and quality requirements. The other seven remain held; see `generated-batch-3.tsv`. The earlier inaccurate take of 病毒 was never published. The verified replacement has independently observed falling bìng and rising dú, two complete word recognitions and matching stored bytes. This release has exactly one prepared card and no unverified media. Hosted verification and scoped database sync follow the release's checks. Neither output count nor a provider response constitutes phonetic approval.
