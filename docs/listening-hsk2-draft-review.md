# HSK 2 Listening Lab draft review

Twelve original episodes follow the current Mandario HSK 2 bookshelf. Each assumes the full HSK 1 course and the HSK 2 material through its prerequisite lesson. The initial ten combined lessons 3–4 and 9–10. Two supplemental episodes now give lessons 3 and 9 their own conversations; the playable registry orders all twelve by prerequisite lesson.

| Draft | Situation | Prerequisite lesson | Target seconds |
| --- | --- | --- | --- |
| `hsk2-01-morning-call` | Arranging a meeting around work and rest | 1 · A day with room to breathe | 35 |
| `hsk2-02-after-school` | Agreeing on a manageable exercise plan | 2 · Find your shared rhythm | 38 |
| `hsk2-03-before-class` | Asking for study help and an introduction | 4 · A plan for the next class | 42 |
| `hsk2-04-at-the-station` | Following walking directions to an office | 5 · Find the way together | 45 |
| `hsk2-05-a-weekend-trip` | Comparing travel experience and arranging accommodation | 6 · A weekend away | 48 |
| `hsk2-06-at-the-shop` | Comparing prices and choosing a suitable size | 7 · Choose what suits you | 50 |
| `hsk2-07-ordering-lunch` | Changing a shared food order | 8 · A table for friends | 53 |
| `hsk2-08-an-afternoon-plan` | Revising an afternoon plan after the weather changes | 10 · When plans change | 56 |
| `hsk2-09-a-small-surprise` | Choosing a gift and confirming an invitation | 11 · Gifts & small surprises | 60 |
| `hsk2-10-after-the-lesson` | Comparing understanding and planning a focused replay | 12 · Tell your own story | 65 |

## Audio preparation

Use Fola for Lin and Puck for Chen, retaining the same voices across all episodes. The speaker names identify the voice assignment. In the restaurant scene Lin plays the server. Each recording needs a clear, calm Mandarin conversation with short turn pauses. Target lengths are authoring estimates. Measure actual duration after generation.

Every draft has empty `starts` and `lineAudioKeys`. Populate these from the final recording during the main audio pipeline. Review speaker identity and pronunciation before using line boundaries for clue replays.

## Content checks

- Read the HSK 2 manifest and all twelve lesson files before drafting. Matched each prerequisite to the canonical lesson slug.
- Checked that the drafts move sequentially through prerequisite lessons 1, 2, 4, 5, 6, 7, 8, 10, 11, and 12.
- Each draft has eight or ten turns, Chinese text, tone-marked pinyin, English translation, and three multiple-choice questions.
- The questions cover the situation, a specific detail, and a reason or intended next action. Question cues reference a valid turn in the dialogue.
- Correct-answer positions total ten each at indices 0, 1, and 2. Titles describe situations without revealing the tested day, time, price, or final choice.
- Revised early drafts to avoid introducing later headwords such as 刚, 带, 出发, 以前, 选, and 把. Used the existing lesson 4 phrase 一支铅笔 when discussing pencils.
- Checked answer logic against the transcript. The final episode deliberately distinguishes the current speakers from the people in the classroom story they discuss.

These are content drafts. No Gemini generation, Cloudinary upload, database writes, or registry changes were performed as part of this authoring task. Audio timing, actual duration, and audible pronunciation remain to be checked against generated recordings.

## Final preparation notes

The recorded episodes include short pre-listen support for 半, 不用, 一会儿, 走过去, 小一点儿 and 句子 where they precede the linked lesson. Experiential 过 uses neutral `guo` in the trip transcript. Measured timing and published line mappings live in the ready JSON files under `content/listening`; these are no longer ungenerated drafts. The supplemental titles are “A visit to Lin’s home” (lesson 3) and “A call from school” (lesson 9).
