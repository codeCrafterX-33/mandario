# HSK 5 and HSK 6 exam import

The release adds 17 HSK 5 papers (90 questions each) and 20 HSK 6 papers (100 questions each): 3,530 source-keyed questions. These are explicitly titled **Listening and Reading Practice**, matching the existing HSK 3/4 scope. Writing is not included or scored. In particular, the HSK 6 read-then-recall writing exercise is not represented as a normal multiple-choice question.

Question text, choices, shared cloze passages and HSK 6 five-sentence banks render as native text, without full-page scans or placeholder choices. Printed answer letters retain their original positions. Listening uses the original recordings, transcoded to 64 kbps MP3 after successful full decoding. Timers use the decoded recording duration, five-minute transfer time, and the source's 45/50-minute reading allocation.

Protected Cloudinary audio stays behind the existing signed-in media endpoint; range requests support seeking to the current exam position. Transcripts, pinyin and locally generated English translations are bundled only through the completed-results review path. Review signatures prevent enrichment of edited questions or mismatched snapshots.

`source-map.json` records the question PDF hash, answer source and complete source keys. `report.json` records all 66 distinct source folders, including excluded papers. Failures include unreadable keys, corrupted PDF Chinese text, two recordings that fail decoding, and two missing readable listening transcripts. No answers or transcripts are guessed. Excluded papers are not registered or imported.

## Reproduce

Use an isolated Python environment with PyMuPDF, pypinyin, CTranslate2 and sentencepiece; ffmpeg/ffprobe must be installed. Source collections are read from the existing `HSK RESOURCES/真题` folder. Generated media remains outside Git.

1. `python scripts/build-hsk56-papers.py`
2. `python scripts/prepare-hsk56-audio.py`
3. `python scripts/prepare-hsk56-review.py`
4. `python scripts/finalize-hsk56-papers.py`
5. `python scripts/translate-hsk56-review.py /path/to/opus-mt-zh-en-ctranslate2`
6. `node scripts/publish-exam-cloud-media.mjs --asset-list tmp/hsk56-audit/audio-assets.json`
7. `node --import tsx scripts/import-hsk56-papers.ts` (validation only)
8. After deploying the registered media/review code, `node --import tsx scripts/import-hsk56-papers.ts --apply`.

The importer creates new exams atomically, requires Cloudinary publication first, accepts an identical repeat, and refuses to overwrite any different existing exam. It does not update questions, attempts, scores or snapshots belonging to HSK 1–4.
