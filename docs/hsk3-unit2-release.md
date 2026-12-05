# HSK 3 Unit 2 — Lessons 5–8

Completed 2026-12-06. This extends the original HSK 3 foundation release; Lessons 1–8 are ready and Lessons 9–12 remain coming soon.

## Learner experience

| Lesson | Original scenario | Main patterns |
| --- | --- | --- |
| 5 · Feel better day by day | Rest, health and gentle routines | Changed-state 了; 越…越…; durations; 又 / 再; degrees of comparison |
| 6 · Find a way through | Find a missing key and understand a practical problem | Potential 得 / 不; 刚 / 刚才; location 呢; compound directions and extensions; conditions |
| 7 · Choose something that fits | Compare clothes, try options and pay | 像…一样; 跟…一样; 不如 / 没有; adjacent-number ranges; quantity + 左右 |
| 8 · People who make a place | Meet neighbours and share a story | Flexible question words; 极了; adjective repetition; 以前 / 后来 |

Each lesson has nine activities, two original conversations, four writing-character entries, four sentence builders, six workbook exercises and six checkpoint questions. Unit 2 adds **116 illustrated word cards**, **22 grammar explanations**, eight conversations, 16 writing entries, 16 builders, 24 exercises and 24 checkpoint questions. Every question has explanatory feedback, and correct answer positions vary across all three options.

The curriculum follows the headword and grammar scope recorded in `content/course/hsk-3/source-checklist.json` and the foundation [source review](hsk3-course-source-review.md). All examples, conversations and assessments are independently authored. The taught word cards now cover **195 of the 300 normalized HSK 3 headwords**; this is a partial-level release, not a claim that HSK 3 is complete. Repeated teaching words and supplements bring the stored total to **213 lesson-word records**.

## Illustrations and the requested faces

Six new scenes were generated with the built-in imagegen tool. Four use the user's supplied friend photographs. Two additional scenes explicitly use the existing HSK 3 and HSK 4 header faces in new learning situations: understanding a map and sharing a courtyard story. The public header stills and videos are unchanged.

All 116 new word cards have an original example and a relevant contextual image. Scenes are reused for related vocabulary. The six optimized 640px WebPs total **533,020 bytes**, **97.33% smaller** than the PNG originals; each is below 100KB. [Artwork, asset paths, reference choices and exact prompts](hsk3-unit2-illustrations.md) are recorded separately. The original reference photos and copies of the two header portraits remain in the Git-excluded `reference-assets/people/` folder.

## Audio and publication

- **357 new** learner-paced recordings published to Cloudinary, bringing HSK 3 to **673 active clips**. All playback combinations—including pattern options—resolve through the HSK 3 manifest.
- Existing DragonHD voices, learner pacing, mono 48kHz mastering and 192kbps MP3 encoding remain in use. Isolated 啊 receives an explicit light-tone override; existing isolated overrides are retained.
- Reviewed pinyin keeps 得 light in potential/degree complements, distinguishes 长 cháng from 长大 zhǎngdà, preserves 假 jià in 请一天假, and uses neutral endings in words such as 头发, 清楚, 裙子, 关系 and 故事.
- The speech hostname initially resolved to a synthetic VPN address and reset connections. Generation succeeded using a temporary verified-address transport through the existing local proxy, retaining the official HTTPS hostname and certificate verification. No environment file, VPN settings or production DNS configuration was changed.
- Scoped publication used `--track=hsk-3`: eight lessons, 213 vocabulary records and 673 audio records. Exact database readback matches local lesson JSON, vocabulary fields and audio URLs. Other tracks retain the same stored counts as the preceding release.

## Verification

- Prisma validation, typecheck, **154/154 tests**, focused ESLint (zero warnings/errors) and whitespace checks pass.
- An isolated production build generated **77/77 pages** with the final content and published audio manifest. The active development cache and private reference photos were excluded from the build copy.
- All **683 unique media URLs** (673 audio clips and ten images across Units 1–2) return HTTP 200 with expected media types. All 673 local MP3s decode and report 48kHz mono audio.
- Unit 1 lesson files match the preceding release snapshot byte for byte. Tests verify cumulative character support for all assessment payloads, valid builders, complete activities, only ready lesson routes, track-isolated next-lesson navigation and lesson-specific vocabulary/audio.

Authenticated browser flows were not re-exercised. Content and media publication is complete; the application changes still need the normal code release before new routes appear on the hosted site. No commit, push or application deployment was performed. Pre-existing saved-word UI work is preserved.

Next curriculum slice: HSK 3 Unit 3, Lessons 9–12, followed by taught full-level vocabulary/grammar acceptance and unit checkpoints.
