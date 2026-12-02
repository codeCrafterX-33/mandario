# HSK 3 focused question presentation

All 25 registered HSK 3 listening and reading practice papers now use focused material for their 1,750 imported questions. The 2,250 generated question crops preserve original Chinese, source pictures, and complete shared banks. The 200 worked examples are shown in the existing **View example** panel. Transcripts were not added; the user requested that the layout be finished first.

`content/hsk3-question-media.json` and `content/hsk3-question-examples.json` are applied through `lib/hsk-question-media.ts`, using the same presentation seam as HSK 2. Both existing database rows and immutable saved-attempt snapshots get the focused layout. Original media references must match before a presentation is upgraded. No database schema or row updates are required, and scoring data, identities, timers, and saved answers remain intact.

The source banks for questions 6–10 and 46–50 contain A–E, although the old importer supplied A–F placeholder buttons. The audited presentation specifies five choices for those groups. The mapper trims only sequential letter placeholders, only when the correct-answer position stays within the source bank. Correct-answer indices are unchanged. Editing a question's media prevents this substitution.

Regenerate with Python containing `pymupdf` and `Pillow`:

```sh
python scripts/build-hsk3-question-media.py
npm run typecheck
npm test
npm run build
```

The generator reads the PDFs listed in `hsk34-source-map.json` under the original HSK resource directory. Shared crop helpers live in `scripts/lib/question_media.py`. Original PDFs and original manifests are retained as source audit material. `hsk3-question-crops.json` records each generated crop's source URL, normalized rectangle, purpose, and output. Deploy the indexes, assets, and code together.

Verification checks all 1,750 source-reference mappings, section-based asset protection, snapshot preservation, answer positions, available media, and worked examples. Source geometry checks verify every shared A–E/A–F bank and reject inclusion of other parts' examples or headings in question prompts. Contact-sheet review samples groups across all papers. These are local checks, not hosted deployment proof. HSK 3 remains listening/reading practice; this change does not add the omitted writing section.
