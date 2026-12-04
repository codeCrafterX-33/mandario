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
