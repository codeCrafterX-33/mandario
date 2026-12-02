# All imported papers: focused questions and bilingual review

| Level | Imported papers | Questions | Listening | Reading |
| --- | ---: | ---: | ---: | ---: |
| HSK 1 | 30 | 1,200 | 600 | 600 |
| HSK 2 | 24 | 1,440 | 840 | 600 |
| HSK 3 | 25 | 1,750 | 1,000 | 750 |
| HSK 4 | 24 | 2,040 | 1,080 | 960 |
| Total | 103 | 6,430 | 3,520 | 2,910 |

No HSK 5 or 6 source papers are currently imported.

Every question uses its own original prompt/picture, with required matching
choices or shared passage retained. Worked examples are separately expandable.
HSK 4 Q80–85 each show the shared passage and only that question's own prompt.
Sentence-order exercises retain all original answer permutations and scoring.

Original manifests, database rows, answer keys and learner snapshots are not
rewritten. Presentation overlays match the original media references; bilingual
review additionally requires a canonical signature of the question, answer,
options, explanation and presentation. Replaced/edited source questions fall
back to their own content.

## Source exceptions checked

- H10902 prints two question28 labels. The second printed28 is question29 in
  sequence; the media audit uses the correct row without changing the key.
- H11224/H11225/H11226 are scanned PDFs. Local OCR geometry plus the numbered
  row grid locates question crops; the sixty listening scripts were read from
  their original written script scans. A local contact sheet was visually checked.
- H11555D is missing original PDF page4. The earlier importer restored that page
  from its DOC. Cropping uses that existing restored image for Q9–10 and offsets
  subsequent original-PDF page coordinates accordingly.
- The HSK 4 sample's Q82 was originally mapped to page18; the printed82–83
  passage is on page19. The overlay corrects this source-page choice.
- H11334 (20), H31332 (40), H41332 (45) have no supplied written script.
  Their105 transcripts are generated from audio, aligned by question and marked
  automatic in the result UI. Recognition errors may remain.
- HSK 4 final listening pairs retain their common spoken passage; answer-key
  headings and footers are removed from extraction.

## Rebuild and verification

Question images: `scripts/build-hsk14-question-media.py` plus existing HSK2/3
builders. Scanned-page geometry/text cache: `scripts/ocr-scanned-question-pages.py`
(requires temporary RapidOCR/ONNX, Pillow). PDF extraction needs PyMuPDF/Pillow.
The source resource paths are local audited inputs, not app runtime dependencies.
The HSK1/4 image builder can resume its temporary checkpoint with
`RESUME_MEDIA_BUILD=1`; omit this flag after changing crop geometry.

Review: run `scripts/prepare-review-sources.py`,
`scripts/prepare-bilingual-review.py`, then
`scripts/translate-review-content.py MODEL_DIRECTORY`. The last command generates
`content/hsk-answer-review.json` and finalizes signatures with the project's
Node/tsx runtime. Pinyin needs pypinyin; English generation needs CTranslate2 and
SentencePiece. The existing translation cache lives under ignored `tmp/`.

Translations and pinyin are automatic drafts with sample checks and explicit
corrections, not a full human linguistic audit. Source Chinese, original paper
images and existing explanations remain visible. Result-only props are created
after ownership, access and completion checks; the active exam payload never
includes the review dataset.
