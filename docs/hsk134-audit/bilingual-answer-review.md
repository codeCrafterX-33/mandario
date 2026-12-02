# Bilingual answer review

Scope now covers all 103 imported HSK 1–4 papers. See `all-imported-question-structure.md` for current counts and source exceptions.

Review text is a source overlay, not a database migration. The completed-results
route checks the signed-in owner, access and attempt status before constructing
review props. Active exam question mapping never imports the bilingual dataset.
The overlay requires the original question text, section, explanation, options
and answer to match (including a canonical presentation signature); edited questions fall back to their existing explanation.
Original immutable snapshots and saved learner answers are not rewritten.

## Sources and generation

- `scripts/prepare-review-sources.py`: extracts numbered listening scripts from
  the original supplied PDF/DOC files; embedded native scripts take precedence.
- `scripts/prepare-bilingual-review.py`: extracts reading/prompt/choice text from
  the same regions used by the focused question images, generates tone-marked
  pinyin, and constructs completed fill-in-the-blank sentences.
- `content/review-sources/*-transcript.json`: automatic audio transcript,
  deduplicated by question. No written listening script was found for this paper.
  Recognition errors may remain; the UI identifies these transcripts explicitly.
- `scripts/translate-review-content.py MODEL_DIRECTORY`: precomputes English
  using a local Chinese-English CTranslate2 model and SentencePiece tokenizer.
  The generator finalizes source signatures through `scripts/finalize-review-signatures.ts`.
  The generation environment needs `ctranslate2` and `sentencepiece`; extraction
  needs `pymupdf` and `pypinyin`. No translation model is needed at app runtime.
- `content/review-sources/english-corrections.json`: explicit translation fixes.
- `content/hsk-answer-review.json`: deployable review content; temporary caches
  live under ignored `tmp/`.

The scripts use the audited local resource paths. English and pinyin are
machine-generated drafts, with sample checks and corrections, not a full human
translation audit. Original Chinese, paper images and original explanations are
retained for comparison. H20902's PDF contains damaged font mappings: extraction
commas are removed, and incomplete listening answer-choice text is omitted rather
than presented as complete. Its listening transcript remains available.

Answer guidance shows the source-key answer, translated correct-choice meaning
when available, and completed sentences for gaps. This is source-based guidance;
it does not invent descriptions of picture distractors or claim a full editorial
explanation for every inference question.
