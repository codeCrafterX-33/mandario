# Think Like a Native Speaker audio

Reuse the exact Gemini takes below. Add the remaining entries to the latest main-lesson Gemini batch after checking the newest staged and published takes. Use Standard Mandarin, consistent voice and a single reading per target. Keep the contextual tones and light syllables listed in the course.

| File | Script | Pinyin | Source or action |
| --- | --- | --- | --- |
| `entries/register-requests-01.mp3` | 请问 | qǐng wèn | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353279/mandario/course-audio/word-gemini-35b13d18403265ec71e08a24.mp3 |
| `entries/register-requests-02.mp3` | 不好意思 | bù hǎo yì si | Queue Gemini |
| `entries/register-requests-03.mp3` | 可以帮我一下吗？ | kě yǐ bāng wǒ yí xià ma | Queue Gemini |
| `entries/register-requests-04.mp3` | 请等一下 | qǐng děng yí xià | Queue Gemini |
| `entries/register-reassure-01.mp3` | 对不起 | duì bu qǐ | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353277/mandario/course-audio/word-gemini-39d45012fdfef2c357116924.mp3 |
| `entries/register-reassure-02.mp3` | 没关系 | méi guān xi | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353168/mandario/course-audio/hsk-1/word-gemini-c0a17ec5cec9e0f7ab196b4b.mp3 |
| `entries/register-reassure-03.mp3` | 不客气 | bú kè qi | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353168/mandario/course-audio/hsk-1/word-gemini-eae470263066e6f866b9ddbe.mp3 |
| `entries/register-reassure-04.mp3` | 谢谢 | xiè xie | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353277/mandario/course-audio/word-gemini-6d751f68d80ee50477f01f2f.mp3 |
| `entries/register-agree-01.mp3` | 行 | xíng | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353247/mandario/course-audio/hsk-4/word-gemini-1b9663fbdba2c8691a05022e.mp3 |
| `entries/register-agree-02.mp3` | 好的 | hǎo de | Queue Gemini |
| `entries/register-agree-03.mp3` | 可以 | kě yǐ | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353287/mandario/course-audio/word-gemini-3b908e7a1b2eadc9fad57554.mp3 |
| `entries/register-agree-04.mp3` | 没问题 | méi wèn tí | Queue Gemini |
| `entries/register-decline-01.mp3` | 不用了，谢谢 | bú yòng le xiè xie | Queue Gemini |
| `entries/register-decline-02.mp3` | 今天不行 | jīn tiān bù xíng | Queue Gemini |
| `entries/register-decline-03.mp3` | 改天吧 | gǎi tiān ba | Queue Gemini |
| `entries/register-decline-04.mp3` | 下次吧 | xià cì ba | Queue Gemini |
| `entries/register-repair-01.mp3` | 对不起 | duì bu qǐ | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353277/mandario/course-audio/word-gemini-39d45012fdfef2c357116924.mp3 |
| `entries/register-repair-02.mp3` | 我没听清 | wǒ méi tīng qīng | Queue Gemini |
| `entries/register-repair-03.mp3` | 请再说一遍 | qǐng zài shuō yí biàn | Queue Gemini |
| `entries/register-repair-04.mp3` | 可以说慢一点吗？ | kě yǐ shuō màn yì diǎn ma | Queue Gemini |

## Chapter and final quiz playback

- Copy `entries/register-requests-01.mp3` to `register-requests-practice.mp3` for 请问. Ready.
- Copy `entries/register-reassure-02.mp3` to `register-reassure-practice.mp3` for 没关系. Ready.
- Copy `entries/register-agree-01.mp3` to `register-agree-practice.mp3` for 行. Ready.
- Copy `entries/register-decline-01.mp3` to `register-decline-practice.mp3` for 不用了，谢谢. Awaiting Gemini.
- Copy `entries/register-repair-01.mp3` to `register-repair-practice.mp3` for 对不起. Ready.

The final quiz uses the ready practice clips for requests, reassurance, agreeing and repairing a conversation. After all entries in a chapter are ready, assemble its recording in display order and add measured cues in lib/chinese-number-audio-cues.ts. Clear the resolved pending entries and practices in lib/mini-course-catalog.ts.

## Verified Gemini batch publication

- `entries/register-requests-03.mp3` · 可以帮我一下吗？ · Gemini batch 186 · `eb872f4efd32d56cbb26aecac48e26490736c97237c51ea0c977a50960795cd2`
- `entries/register-decline-01.mp3` · 不用了，谢谢 · Gemini batch 186 · `f47e9332b4453e2f7d2c90772f0cb3b759efc2f57640e848787d2e08970b0156`
- `entries/register-decline-02.mp3` · 今天不行 · Gemini batch 186 · `f469a86179b098713cbc47a107ba9eb5977924519c558ba2fc17a8a2d4af75eb`
- `entries/register-decline-03.mp3` · 改天吧 · Gemini batch 186 · `5832d532b23ac98d4683b006646480cc0581cf35bb46215281358b6a8c415e4f`
- `entries/register-repair-02.mp3` · 我没听清 · Gemini batch 186 · `643c903988744ae0b27c31b0adac1ab265ed5ab6a9a85820ccb3fa5668ba65b6`
- `entries/register-repair-04.mp3` · 可以说慢一点吗？ · Gemini batch 186 · `b7cccdbb488ca306bb1df7e1ab40947e5e8301676a574eba1dc9b1dcf1706062`

## Verified Gemini batch publication

- `entries/register-requests-02.mp3` · 不好意思 · reused Gemini recording from `public/mini-courses/everyday-chinese-expressions/entries/expressions-sorry-02.mp3` · `9f4d843fcfed1790320e1d51fff80f4ed86e1f97b05a39ebe4d720410b1bdc8f`
- `entries/register-agree-04.mp3` · 没问题 · reused Gemini recording from `public/mini-courses/everyday-chinese-expressions/entries/expressions-agree-04.mp3` · `8b9351ff6f32ad640327b4cb6d823af316917bb25f6f4f82f185c7ef3172f394`
