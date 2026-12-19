# Mandario HSK 1–6: the supplied PDFs versus the vocabulary catalog

Baseline: `42b060a3757c009aeb1e677a508ca9bf2570119f`. This is a **before-change audit**, not a claim that materials have been imported, recorded or deployed.

For the subsequent fix, live results and release limits, see [the repair report](FIX-REPORT.md).

For verified follow-on rollouts, see [release progress](RELEASE-PROGRESS.md).

## PDF evidence

HSK 1–4 are cumulative. The previous PDF’s headings were compared row by row with the next PDF; the repeated prefixes agree. The table counts only new numbered blocks (1–150, 151–300, 301–600, 601–1,200). The HSK4 PDF physically skips #677: page 41 ends at #676 戴 and page 42 begins with #678 当时. HSK5’s actual 20-page file stops at #437 果实. It is a partial, mixed headword source, **not** an independent 1,300-word list. The HSK6 file includes repeated senses/readings, not 2,623 unique learner words. These are legacy-source comparisons, not claims about the HSK 3.0 syllabus.

| HSK | In-scope PDF rows | Distinct headings | Taught here | Not taught here | Of gaps: taught in another HSK track | Of gaps: absent from all active DB vocabulary | Found in live mobile level |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 150 | 150 | 148 | 2 | 2 | 0 | 148 |
| 2 | 150 | 149 | 149 | 0 | 0 | 0 | 149 |
| 3 | 300 | 298 | 289 | 9 | 7 | 2 | 289 |
| 4 | 599 | 599 | 584 | 15 | 7 | 7 | 584 |
| 5 | 437 | 388 | 54 | 334 | 30 | 301 | 54 |
| 6 | 2623 | 2502 | 156 | 2346 | 50 | 2291 | 156 |

A printed heading is one unit, not one automatically required card or one pronunciation. For 那（那儿） and 这（这儿）, both forms must exist to count the row covered. Paired connectors must match in full, allowing only ellipsis typography. Exact readings, separate senses, other-level cards and Elementary/non-track cards are reported separately. “Taught” means a checked-in lesson’s word list; merely mentioning a word in a sentence does not count. An exact headword and reading is not proof a particular sense is taught or that an audio file sounds correct.

### What to fix first

- HSK1’s two same-level gaps are **零 and 说话**; both already have HSK2 learner cards. For example, the HSK1 PDF also prints 喂 wèi while the existing HSK1 card teaches wéi. Do not clone the HSK2 cards or silently reuse a different pronunciation.
- The two HSK3 PDF headwords absent from the entire active DB are **动物园 and 黄河**. The seven at HSK4 are **不好意思、只有、排球、离婚、美好、计算机、高级**. 只有 is not the same standalone recording as the paired connector 只有…才…. 排球 has a misplaced printed tone mark; use the dictionary spelling pái qiú if publishing.
- HSK2 repeats 对 for two senses. HSK3 repeats both 花 (same pronunciation, different senses) and 只 (zhī versus zhǐ). HSK5 has 49 additional rows for repeated spellings; HSK6 has 121. Different readings such as 挨 āi/ái must not share audio without resolving the sense; the source itself contains occasional typos and sandhi.
- Literal same-level PDF gaps do not add to the separate checklist gaps. In HSK5, 281 of 1,128 checklist gaps are also attested in that level’s available PDF. In HSK6, 2,155 of 2,345 checklist gaps are also attested there. The remaining checklist gaps are **checklist-only evidence** for this comparison.

## Repository checklists, storage and the live catalog

| HSK | Repo target | Target taught | Repo-only comparison: missing | Unique headwords taught in track | Active DB rows / unique at level | Hosted mobile: level / track unique |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 150 | 150 | 0 | 205 | 701 / 560 | 205 / 205 |
| 2 | 150 | 150 | 0 | 184 | 206 / 184 | 184 / 184 |
| 3 | 300 | 300 | 0 | 336 | 358 / 337 | 337 / 336 |
| 4 | 600 | 600 | 0 | 600 | 600 / 600 | 600 / 600 |
| 5 | 1300 | 172 | 1128 | 365 | 446 / 365 | 365 / 365 |
| 6 | 2500 | 155 | 2345 | 382 | 495 / 382 | 382 / 382 |

HSK1 uses the explicit 150-word test fixture in `tests/hsk-course.test.ts`, not an `official-vocabulary.json` file. HSK2–6 use those files. HSK2’s separate source checklist has 150 printed rows with 149 unique headings; it includes 回答、欢迎、狗、猫、自行车 that the separate official list lacks. HSK3/4 source checklist and official set agree with each other, not with every heading in the local PDF. HSK5/6 source-checklist files point to their official headword file; they are not independent source corroboration.

The configured Neon database was inspected in a read-only transaction for active vocabulary records and course-audio references only. The HSK1 DB-level count includes Elementary; the hosted HSK1 level deck does not. Hosted HSK3 level includes a standalone 坚持 card not returned by track-only queries. Snapshot: 2,806 active stored cards and 11,054 course-audio references; **references are not proof of actual playable or correct recordings**. Guest requests were verified at the documented host, `mandario.joincampusly.tech`: real JSON on the six level/track endpoints, stable track-card IDs matching the database snapshot. The hosted web vocabulary view redirects guests to Clerk sign-in; an authenticated browser and a physical native device were not verified. Four sampled hosted playback paths for 你好、爱情、报道、权衡 returned decodable, non-silent MP3s. None of this sample establishes complete audio coverage.

## Evidence files

- **pdf-headwords.tsv**: every in-scope numbered PDF row; original heading, normalized forms, confirmed reading or blank, page and row, static/DB/live coverage. Only factual word data are included, no publisher definitions, examples, images or audio.
- **pdf-gaps.tsv**: every unique PDF heading not taught in that level, with other-level/DB/live status.
- **checklist-gaps.tsv**: every missing per-level repo checklist heading; indicates whether the available level PDF also attests it and whether any reading-tagged audio candidate exists. Blank candidate fields mean no suitable reading-tagged reference indexed, not “every possible file tested.”
- **review.tsv**: pronunciation conflicts, repeated spellings/senses, partial reading evidence, variants, paired connectors and typography decisions. A blank confirmed reading means unresolved; it is never filled by guessing. Source typos and tone sandhi sometimes differ from legitimate canonical dictionary readings.
- **summary.json**: per-level totals, source-file SHA-256 fingerprints, baseline commit and date.

## Recovery and verification method

The PDFs have an unusable Chinese ToUnicode map. All 268 pages were processed by numbered row; the visible Chinese glyphs were extracted by geometric coordinates, matched against system-font outlines and cross-checked against independent pinyin/headword evidence. Unassigned/disagreeing glyphs were checked on visual render sheets and split lines inspected at page scale. The decoders did not use the replacement characters as vocabulary. Examples: HSK6 #27 拔苗助长 and #2593 总而言之 were split across their printed row, #2 has trailing sentence punctuation. HSK5 #238–239 were visually disambiguated as 滴, not 滳. Repeated earlier-level prefixes were compared rather than assumed identical. Reading comparisons ignore whitespace, capitalization, apostrophes and ellipsis width, not tones or different words. A comparison at heading level alone is **not** a sign-off on word senses or recordings.
