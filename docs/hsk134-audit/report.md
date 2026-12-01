# HSK 1, 3, and 4 source audit

Source roots: `HSK1级真题 34套`, `HSK3级真题 32套`, and `HSK4级真题 32套` under the supplied `HSK RESOURCES/真题` directory. `inventory.json` lists every non-hidden resource by folder, file type, size, SHA-256 digest, PDF page count, extractable text size, and potential answer pages. `hsk1-source-map.json` records the specific source paper, answer key, audio, page groups, and 40 answers used for each imported HSK 1 exam.

## HSK 1

34 folders and 158 non-hidden files. The source papers specify 40 questions: 20 listening and 20 reading. They describe about 40 minutes including five minutes for personal details; the app timer runs the actual listening track, three minutes for answer transfer, and 17 minutes for reading.

30 full papers were imported: the official sample, 24 papers with text-readable PDF answer keys, three scanned papers whose answer pages were manually read, H11333 with an answer key recovered from its legacy DOC file, and H11555D. The H11555D PDF omits questions 9–10; those two questions were restored from its DOC source, while the other pages use the clearer original PDF. Every imported paper has 40 answers and source-page images. The listening audio was transcoded to browser-compatible MP3 and decoded before import.

Four folders were not imported:

- H11227 has a complete scanned key, but its audio is a mislabeled MP4/AAC file with a corrupt input packet. FFmpeg `-xerror` fails during full decode.
- H11451, H11552, and H11556 have no complete answer key in the supplied folder. Their question PDFs alone cannot establish correct answers.

## HSK 3

32 folders and 149 non-hidden files. The official sample specifies 80 questions: 40 listening, 30 reading, and 10 writing. The source describes about 90 minutes including five minutes for personal details. 26 folders have text-readable objective answer keys across PDF or DOC sources. H31438 explicitly lacks listening audio. Six folders have no text-readable complete objective key in the supplied PDFs or DOCs: H31331, H31335, H31446, H31447, H31448, and H31550; scanned material may still contain a key.

25 HSK 3 papers with complete readable objective keys and playable audio were prepared and imported as listening and reading practice exams (70 questions each). Writing questions 71–80 are intentionally omitted. Each paper keeps the original question pages and audio, with a timer covering the recording, five minutes for answer transfer, and 30 minutes for reading. H31438 is excluded because its folder has no audio. The six folders named above remain excluded because their keys were not verified.

## HSK 4

32 folders and 143 non-hidden files. The official sample specifies 100 questions: 45 listening, 40 reading, and 15 writing. The source describes about 105 minutes including five minutes for personal details. The reading section includes three-sentence ordering questions 56–65, which need an ordering response rather than the current choice UI. 26 folders have text-readable objective answer keys across PDF or DOC sources. H41335 and H41438 explicitly lack listening audio. H41110 contains an audio file named `HSK4 - H41010.mp3`, so its alignment needs verification. Six folders have no text-readable complete objective key in the supplied PDFs or DOCs: H41222, H41223, H41224, H41225, H41331, and H41335; scanned material may still contain a key.

24 HSK 4 papers with complete readable objective keys and playable audio were imported as listening and reading practice exams (85 questions each). Writing questions 86–100 are intentionally omitted. Reading questions 56–65 use all six A/B/C sentence orderings as answer choices. Each paper keeps the original question pages and audio, with a timer covering the recording, five minutes for answer transfer, and 40 minutes for reading. H41438 has no audio; H41110's audio is named for H41010 and its alignment could not be established, so both are excluded. H41002 uses the alternate recording that fully decoded without errors. The six folders named above remain excluded because their keys were not verified.

## Verification boundary

`hsk34-source-map.json` records the selected question PDF, answer file, audio, page numbers, and answer sequence for each prepared HSK 3/4 paper. Import validation checks every answer position, image asset, and recording before database insertion. The imported papers are practice exams, not full official exams; the 120/200 mark shown for listening and reading is an app practice threshold, while the official HSK 3/4 180/300 passing mark includes writing. The original resource directories were not modified.
