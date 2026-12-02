# HSK 2 question presentation

All 24 registered HSK 2 papers use question-focused material. H20901 and H21004 retain their existing individual pictures and native text. The remaining 22 papers use 1,784 source crops for 1,320 questions. A shared lettered picture or response bank stays together when questions depend on it. Printed Chinese and pinyin are preserved.

There are 192 original worked-example crops (eight example groups per paper). Examples appear in a separate expandable **View example** panel. Groups 16–20 and 56–60 have no new worked example in these sources; their different answer banks must not be paired with a previous group's sample answer.

## Data and attempts

No database schema migration or database writes are needed. `lib/hsk-question-media.ts` upgrades presentation when `mapStoredQuestions` reads either current rows or immutable snapshots. Original source-page references must match the generated index before crops are substituted, so manually edited question media is left alone. Answers, question IDs, question order, timers, saved responses, and attempt revisions are not changed.

The original manifests remain the source audit record. `content/hsk2-question-media.json` contains only original media references and their question crops. `content/hsk2-question-examples.json` contains only worked-example media references. The media endpoint still requires its existing authentication, attempt and section checks. Deploy the generated images and both JSON indexes along with the code; do not deploy a partial set.

## Reproduction and review

Use Python with `pymupdf` and `Pillow` installed, then run:

```sh
python scripts/build-hsk2-question-media.py
npm run typecheck
npm test
npm run build
```

The source PDF directory is recorded in `source-map.json`. Original source files are read only. `--code H21003` builds a single-paper preview index under ignored `tmp/` and regenerates that paper's media; regenerate the full indexes before publishing any source-boundary changes.

`question-crops.json` records each question's original source URL, normalized crop rectangle, crop purpose, and output URL. Question anchors establish boundaries; shared banks exclude worked examples; the next part heading ends a prompt crop even when the next part begins on the same page. Automated checks cover all question IDs, source-reference guards, section access classification, generated assets, and example parsing. Visual contact-sheet review sampled the picture and question groups across all 22 converted papers, and the example panel was checked in local Chrome. This is local verification, not hosted deployment proof.

HSK 1 and HSK 3–6 conversion is outside this first HSK 2 slice.

## Native text choices (H20901 reference)

HSK2 listening21–35 must render Chinese text and pinyin inside the A/B/C answer
buttons. A cropped answer-row screenshot is not the native H20901 structure.
`build-hsk2-native-listening-choices.py` generates source-only choice data for the
22 other papers; H20901/H21004 retain their existing native text. The mapper
removes answer-row images only when the original options, wording and source
image references match. Old snapshots gain the same display without changing
stored data or answer indices. Picture-choice sections keep their images.

Some Word-generated PDFs use table clipping paths that hide wrapped words. The
builder recovers complete A/B/C cells from in-memory unclipped streams, retaining
font state and original cell membership instead of interleaving neighboring rows.
H20902 choices were separately checked against those unclipped source cells.
The deployed choice dataset contains no answer key or listening transcript.
Generate choices before rebuilding bilingual-review content/signatures.
