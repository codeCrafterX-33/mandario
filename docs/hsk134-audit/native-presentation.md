# Native question presentations for HSK 1, 3 and 4

The H20901 presentation standard is applied by question type, preserving original
paper structures and answer positions. Source paper manifests remain immutable.

| Level | Papers | Questions | Presentation |
| --- | ---: | ---: | --- |
| HSK 1 | 30 | 1,200 | Picture true/false; three-picture rows; six-picture matching; printed listening choices; picture/word reading; response matching; missing words |
| HSK 3 | 25 | 1,750 | Six- then five-picture matching; printed true/false statements; listening text choices; six- then five-response matching; missing words; reading passages |
| HSK 4 | 24 | 2,040 | Printed true/false statements; four listening choices; missing words; A/B/C ordering with all six permutations; reading and shared passages |

There are no imported HSK 5 or 6 source papers in this checkout. Existing HSK 3/4
imports cover listening and reading; this conversion does not invent writing tasks.

## Source handling

`scripts/build-hsk134-native-presentation.py` uses audited source PDF geometry,
printed passage/statement/choices only, and the existing Cloudinary media route.
It emits 4,990 client-safe presentations and 1,385 individually cropped pictures.
HSK 1 gets tone-marked ruby; HSK 3/4 retain the source's Chinese-only presentation.

Scanned H11224/H11225/H11226 picture banks were visually checked against all six
original bank pages; their cell rectangles are explicit because OCR misses labels.
Worked examples are separate from question images. Wrapped PDF table cells are
read without clipping. H10902/H11008 reading side banks wrap to the left margin;
verified transcriptions are in `content/review-sources/hsk1-native-choice-corrections.json`.
Lower-case watermark fragments are excluded from printed text.

## Compatibility and publishing

The shared native overlay requires the original normalized question signature and
unchanged option count. It upgrades old snapshots at read time without writing them.
Edited questions are preserved. Persisted native rows normalize idempotently.
Stored answer positions are calculated by nonempty slot index, including duplicates.
The publisher changes only presentation and option text, uses an updatedAt guard,
backs up rows, records an audit entry, and verifies the persisted normalized result.

1. Build presentations with the Python environment containing PyMuPDF/Pillow/pypinyin.
2. Upload `tmp/hsk134-native-picture-assets.json` using `publish-exam-cloud-media.mjs --asset-list`.
3. Run `scripts/finalize-review-signatures.ts` after the overlay is generated.
4. Run typecheck, tests and production build; deploy code plus Cloudinary manifest.
5. Dry-run and apply `scripts/publish-exam-presentations.ts`, then inspect live sections.

Original media needed by fallback mappings or immutable snapshots remains retained.
Do not delete an asset solely because the new normalizer no longer displays it.
