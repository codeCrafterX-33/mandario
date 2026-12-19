# Chinese Idioms audio

Reuse the exact Gemini takes below. Add the remaining entries to the latest main-lesson Gemini batch after checking the newest staged and published takes. Use Standard Mandarin, consistent voice and a single reading per target. Keep the contextual tones and light syllables listed in the course.

| File | Script | Pinyin | Source or action |
| --- | --- | --- | --- |
| `entries/idiom-snake-01.mp3` | 画蛇添足 | huà shé tiān zú | Queue Gemini |
| `entries/idiom-snake-02.mp3` | 脚 | jiǎo | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353201/mandario/course-audio/hsk-3/word-gemini-64f46d8a316d218a6da0e558.mp3 |
| `entries/idiom-snake-03.mp3` | 加上这个就是画蛇添足 | jiā shàng zhè ge jiù shì huà shé tiān zú | Queue Gemini |
| `entries/idiom-rabbit-01.mp3` | 守株待兔 | shǒu zhū dài tù | Queue Gemini |
| `entries/idiom-rabbit-02.mp3` | 等 | děng | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353284/mandario/course-audio/word-gemini-7fdf9bd94f1a02093ce935d4.mp3 |
| `entries/idiom-rabbit-03.mp3` | 我们不能守株待兔 | wǒ men bù néng shǒu zhū dài tù | Queue Gemini |
| `entries/idiom-frog-01.mp3` | 井底之蛙 | jǐng dǐ zhī wā | Queue Gemini |
| `entries/idiom-frog-02.mp3` | 世界 | shì jiè | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353292/mandario/course-audio/word-gemini-27f046372a2a4e2ce722c4dc.mp3 |
| `entries/idiom-frog-03.mp3` | 我以前就像井底之蛙 | wǒ yǐ qián jiù xiàng jǐng dǐ zhī wā | Queue Gemini |
| `entries/idiom-sheep-01.mp3` | 亡羊补牢 | wáng yáng bǔ láo | Queue Gemini |
| `entries/idiom-sheep-02.mp3` | 修理 | xiū lǐ | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353248/mandario/course-audio/hsk-4/word-gemini-30a6759a6b1949cce1f91425.mp3 |
| `entries/idiom-sheep-03.mp3` | 现在亡羊补牢还来得及 | xiàn zài wáng yáng bǔ láo hái lái de jí | Queue Gemini |

## Chapter and final quiz playback

- Copy `entries/idiom-snake-02.mp3` to `idiom-snake-practice.mp3` for 脚. Ready.
- Copy `entries/idiom-rabbit-02.mp3` to `idiom-rabbit-practice.mp3` for 等. Ready.
- Copy `entries/idiom-frog-02.mp3` to `idiom-frog-practice.mp3` for 世界. Ready.
- Copy `entries/idiom-sheep-02.mp3` to `idiom-sheep-practice.mp3` for 修理. Ready.

The final quiz uses the ready practice clips for the four illustrated stories. Each uses an existing Gemini recording as a Mandarin clue for choosing an idiom. After all entries in a chapter are ready, assemble its recording in display order and add measured cues in lib/chinese-number-audio-cues.ts. Clear the resolved pending entries and practices in lib/mini-course-catalog.ts.

## Story references

- [畫蛇添足](https://dict.idioms.moe.edu.tw/idiomView.jsp?ID=-23&la=0&webMd=2)
- [守株待兔](https://dict.idioms.moe.edu.tw/idiomView.jsp?ID=39&la=0&webMd=1)
- [井底之蛙](https://dict.idioms.moe.edu.tw/idiomView.jsp?ID=380&la=1&webMd=1)
- [亡羊補牢](https://dict.idioms.moe.edu.tw/idiomView.jsp?ID=482)

The course uses original retellings and modern usage examples. The built-in image generator produced a four-panel watercolor-and-ink atlas on warm paper with no text. The prompt pictured a painter adding feet to a snake, a farmer waiting beside a stump, a frog looking up from a well, and a keeper repairing a sheep pen. The four exported illustrations are in `public/images/mandario/mini-courses/chinese-idioms/`.

## Verified Gemini batch publication

- `entries/idiom-frog-01.mp3` · 井底之蛙 · Gemini batch 188 · `3ff0af2d1bb1904bff6dc6d0772bf80ea4a9df9577db5d88f9ee4671a349d874`
