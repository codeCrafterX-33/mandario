# HSK 3 foundation and Unit 1 — 2026-12-06

## Scope and originality

Four independently authored Mandario lessons introduce planning and preparation, routes and meeting places, welcoming guests, and shared interests. Each has nine activities, two original conversations, four writing characters, four sentence builders, six workbook exercises and six lesson-checkpoint questions. Lessons 5–12 are planned and have no playable routes.

The source materials guide proficiency goals, headwords and grammar concepts only. No textbook dialogues, exercises, illustrations, answer keys, recordings or scanned pages are reproduced. The original illustrations reuse the established Mandario ivory, jade and coral style. Familiar characters are deliberately revisited for writing practice.

## References consulted

- Local root: `/Users/codecrafterx/Desktop/HSK RESOURCES`.
- `Student books and workbooks/学生用书/课本 9本/HSK标准教程3.pdf`, contents on PDF pages 12, 14, 16 and 18. The vocabulary/grammar columns guide scope. The sequence is regrouped into twelve Mandario lessons rather than following the source lesson titles or dialogues.
- `HSK 词汇 6本/HSK3 词汇.pdf`: headword scope reference. Its text extraction has a broken CJK font map; extracted Chinese is not used as authored text.
- [HSK 2.0 Level 3 headword cross-check](https://www.hanzistroke.com/course/hsk-2-0-level-3), retrieved 2026-12-06: headwords only, without its definitions or examples.

The cross-check presents 300 entries but repeats 花 for its noun and verb senses and joins 黄河 in its preview. The normalized planning list keeps one 花 headword and separate 黄 / 河, yielding 300 distinct headwords. Paired connectors use … punctuation. Supplemental teaching words are tracked without inflating that count. These choices are recorded in `content/course/hsk-3/source-checklist.json` for later review.

## Unit 1 progression

1. **A plan worth making** — ready results with verb + 好; complete absence with 一…也没 / 不…; 那 as an information-based response; action + 以前.
2. **Meet me by the library** — simple 来 / 去 directional complements, ordered actions, quarter-hour clock time, and 能不…吗 rhetorical questions.
3. **A table that welcomes** — 还是 / 或者; location + verb + 着 existence scenes; predictive 会; 一共 totals.
4. **Make time for what you love** — 又…又…; an accompanying state with verb + 着 + verb; simultaneous actions with 一边…一边…; 越来越; manner 地 before verbs.

The 12-lesson plan assigns every normalized headword and the reviewed grammar concepts, including later potential/state/directional complements, flexible question pronouns, comparisons, durations, 把 and 被. **Planned coverage is not taught coverage.** Full-level acceptance must check the actual twelve lessons when they are authored.

## Release evidence

- Four lessons, **97 lesson-word records**, 17 grammar explanations with multiple examples, eight conversations, 16 writing-character entries, 16 builders, 24 workbook exercises and 24 lesson-checkpoint questions.
- Four original contextual scenes reused across related word cards, with an example sentence on every card. WebPs total **361,708 bytes**; all are 640px square and below 100KB.
- **316** learner-paced DragonHD recordings generated, normalized to mono 48kHz / 192kbps MP3, uploaded to Cloudinary and resolved through an independent HSK 3 audio manifest. Isolated 地 (de) and 教 (jiāo) receive explicit pronunciation overrides; existing overrides remain intact. Authored manner-phrase pinyin preserves neutral 地, while 地图 / 地方 retain dì.
- Published only `--track=hsk-3`. Exact database readback matches four lesson JSON payloads, all 97 vocabulary records and all 316 audio URLs. No schema migration was needed.
- All **320** unique CDN media URLs return HTTP 200 with expected media types. Every one of the 316 local MP3s decodes successfully and reports 48kHz mono audio.
- Prisma validation, typecheck, **153/153 tests**, focused ESLint (zero warnings/errors) and whitespace checks pass. An isolated production build generated **73/73** pages, preserving the active workspace’s development cache. Build validation used no Clerk/database configuration.

Authenticated browser flows were not re-exercised for this milestone. Content/media publication is complete; application code still needs a normal release before new routes appear on the hosted site. No commit, push or deployment-configuration change was made. Pre-existing saved-word UI changes remain in the worktree.

## Subsequent Unit 2 release — 2026-12-06

Lessons 5–8 are now ready. They add 116 illustrated word cards, 22 grammar explanations and 357 recordings, bringing HSK 3 to eight ready lessons, 213 lesson-word records and 673 audio records. The taught word cards cover 195/300 normalized level-specific headwords; the full level is not yet complete. See [the Unit 2 release evidence](hsk3-unit2-release.md) for current counts, publication and validation. The foundation evidence above records the earlier four-lesson release.

## Unit 3 preparation — 2026-12-06

All twelve authored lessons now teach the stored 300 normalized headwords. [Unit 3 evidence](hsk3-unit3-release.md) records actual full-level coverage, three unit checkpoints and outstanding publication gates. The earlier sections retain their historical release evidence; final Unit 3 publication is not yet complete.
