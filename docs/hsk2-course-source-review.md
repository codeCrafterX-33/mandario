# HSK 2 course reference review

Reviewed 2026-12-04. Reference files remain outside the repository. No publisher prose, exercises, answers, images, or audio have been imported.

## References inspected

Under `/Users/codecrafterx/Desktop/HSK RESOURCES/`:

- `HSK 词汇 6本/HSK2 词汇.pdf`: rendered and read PDF pages 8–15, numbered vocabulary entries 151–300. Extracted text has broken Chinese font mappings, so headwords were checked visually.
- `Student books and workbooks/学生用书/课本 9本/HSK标准教程2.pdf`: rendered and read PDF pages 14–16 (level scope), 18–23 (contents, vocabulary and grammar columns). This is a scanned PDF. The 15 source chapters are reorganized into 12 independently authored Mandario lessons.
- `HSK教师用书 9本/HSK2教师用书.pdf`: rendered and read PDF pages 4–6 (teaching-method notes, contents, initial vocabulary/grammar objectives). No teacher answers or teaching scripts are reused.

The workbook, slides and publisher listening files are available but are not content inputs for this milestone.

## Vocabulary normalization

`content/course/hsk-2/source-checklist.json` preserves the 150 numbered local vocabulary entries as headwords only. There are two senses of 对, and the connectors 因为…所以… and 虽然…但是… are counted as paired entries. The PDF also places 狗 and 猫 among its level-2 entries, while Mandario already teaches them in HSK 1.

A second 150-entry HSK 2.0 headword checklist, `official-vocabulary.json`, was cross-checked against https://www.hanzistroke.com/course/hsk-2-0-level-2. It includes entries absent from the local list such as 宾馆, 零, 面条, 说话, 往 and 只. The plan covers the union of both checklists. Supplemental words (such as 才, 帮, 男人, 女人, 公斤 and 船) do not increase the 150-word coverage numerator.

Automated tests enforce **planned** coverage now. Full **taught** coverage will be enforced only when Lessons 5–12 exist. A lesson's vocabulary metadata is a planning checklist, not a learner's completed vocabulary count.

## Grammar mapping

The machine-readable checklist maps each grammar topic to a Mandario lesson. It includes the source contents' easy-to-miss topics: approximate quantities with 几/多, 是不是 questions, 多 + adjective questions, 的 phrases, 一下, 真, 是……的 agent emphasis, …的时候, two senses of 还, 有点儿, 怎么 asking reasons, repeated measure words, 呢, 好吗, pivotal sentences, result complements, 第 sequencing, 对, verb-phrase modifiers, rhetorical 不是…吗, 往 and 都…了. It also includes the requested extension goals 才, 正在 and 除了…以外.

Unit 1 focuses on daily routines, shared activities, family connections and study plans. It introduces 每…都…, 正在, 已经, 就/才, 得, reduplicated verbs, 给/让/帮, imminent-event patterns and polite permission. Later lessons revisit and integrate these structures.

All dialogues, builder sentences, distractors, feedback, grammar explanations and stroke drawings are authored for Mandario. New recordings are generated from these original strings only.

## Unit 2 review — 2026-12-05

Rechecked the student-book contents on PDF pages 20 and 22 against the existing vocabulary and teacher-reference checklists. Chapters 7–8 identify 还, 就, 离, 呢, 再 and repeated verbs; Chapters 11–12 identify 比 and 得; Chapter 13 identifies rhetorical 不是…吗 and 往; Chapter 14 identifies 过 and 次. Repeated measure words from Chapter 6 are practised in the meal lesson. 虽然…但是… remains assigned to Unit 3.

Mandario Lessons 5–8 reorganize these objectives into town directions, travel experience, shopping comparisons and shared meals. All eight conversations, practice sentences, distractors, feedback and stroke paths are independently authored. The 13 new illustrations are generated originals, and recordings use only Mandario-authored text. No publisher exercise, illustration, dialogue or recording is imported. Supplemental teaching words include 短, 好喝, 除了, 以外, 碗 and 条; they do not inflate the official-word coverage numerator. Full taught vocabulary coverage remains a Unit 3 acceptance condition.

## Unit 3 and level completion — 2026-12-05

Rechecked the source contents page (PDF page 22) for continuing-state 着, 虽然…但是…, frequency 次, imminent changes and 都…了 emphasis. The existing vocabulary/grammar checklists guide scope only. Unit 3 reorganizes the objectives into health, changing weather, thoughtful gifts and learning stories, using independently authored dialogues, exercises, explanations, drawings and generated recordings.

Automated checks now enforce taught coverage of all 150 official HSK 2 headwords and every entry in the normalized local vocabulary list. Grammar proof checks the actual notes and examples, rather than relying only on manifest planning metadata. Three original unit checkpoints assess only cumulatively taught characters, including in distractors and feedback. Their questions and media are isolated from HSK 1 during lookup and publishing.

The final course has 200 lesson-word records, including reviews and supplemental teaching words; this does not mean 200 distinct official HSK 2 words. Supplemental 一定 and 句 make comparison of certainty and sentence counts explicit. Pinyin labels preserve 只 zhǐ for “only” versus zhī for animal counts, with neutral endings in 意思 and 眼睛.
