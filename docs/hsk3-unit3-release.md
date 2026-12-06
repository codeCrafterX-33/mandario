# HSK 3 Unit 3 and full-level coverage

Prepared 2026-12-06. Publication and release remain pending; this document records the current evidence without claiming a completed milestone.

## Curriculum

Lessons 9–12 complete the twelve-lesson HSK 3 track. They add 139 lesson-word records and 26 grammar notes, bringing the track to 352 word records and 65 grammar notes. All 300 distinct headwords in the stored normalized HSK 2.0 Level 3 list are now present in actual lesson word cards. This is coverage against that stored list, not HSK 3.0 certification. The source preview repeats 花 and joins 黄河; the normalized list keeps one 花 and separate 黄 / 河, as documented in the [source review](hsk3-course-source-review.md).

| Lesson | Situation | Main patterns |
| --- | --- | --- |
| 9 · A journey in your own words | Planning travel and describing nature | 把; results and directions |
| 10 · Keep a day worth remembering | Celebrations and memories | Complex 得 clauses; ABAB verbs; 只要…就…; 不但…而且…; 关于 |
| 11 · Make learning part of life | Study and everyday plans | 被; 让 / 叫; 使 / 让; conditions; 除了; 完成 / 结束; 借 |
| 12 · Tell the whole story | Returning home and sharing experiences | Continuing durations; repeated verbs; 差 clock times; 为 / 为了; 只 / 只有 / 只要; 多么 |

Each new lesson has nine activities, two conversations, four writing entries, four builders, six workbook exercises and six lesson questions. Lesson 5 also gains explicit 一些 / 多了 comparison examples. Three original five-minute unit checkpoints each contain twelve questions: four listening, four reading and four grammar. Checkpoints use the existing HSK 3–4 Intermediate exam category. Cloze pinyin preserves blanks.

## Media

410 new recordings are uploaded and the manifest now contains 1,083 Cloudinary HTTPS audio records. Track-specific isolated pronunciation overrides cover 过, 还, 为, 种, 发 and 差 without changing the lower tracks' defaults. New recordings are mastered as 48kHz mono MP3s.

Eight original 640px illustrations are ready locally; see [artwork and exact prompts](hsk3-unit3-illustrations.md). Image publication is awaiting explicit permission for the facial likenesses and public Cloudinary destination after automatic approval review rejected the upload. No alternate public destination is being used.

## Checks and remaining release gates

- Prisma validation, typecheck, focused ESLint and whitespace checks pass.
- Full suite: 157/158 pass. The remaining image-publication test fails because the eight new images still use local paths. It must pass after authorized upload; the requirement has not been relaxed.
- Coverage checks pass for all 300 taught headwords, enumerated grammar explanations/examples, cumulative assessment characters, published playback combinations and checkpoint category/cloze safeguards.
- Still required: approved image publication, database publication/readback, final media verification, exact release snapshot build/checks, commit and push. Existing automatic deployment handles the code release; no hosting dashboard is required.

The preceding Units 1–2 release was pushed as `7106065f`. Its earlier documentation records checks performed before that push. Pre-existing saved-word UI work remains outside this curriculum release. Authenticated browser flows and the hosted Unit 3 release have not been verified.
