# Chinese Without Translation audio

Reuse the exact Gemini takes below. Add the remaining entries to the latest main-lesson Gemini batch after checking the newest staged and published takes. Use Standard Mandarin, consistent voice and a single reading per target. Keep the contextual tones and light syllables listed in the course.

| File | Script | Pinyin | Source or action |
| --- | --- | --- | --- |
| `entries/picture-people-01.mp3` | 老师 | lǎo shī | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353277/mandario/course-audio/word-gemini-c9d391f6170a948017ac012e.mp3 |
| `entries/picture-people-02.mp3` | 学生 | xué shēng | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353278/mandario/course-audio/word-gemini-b8afed6a16dfdb7abdc4fc38.mp3 |
| `entries/picture-people-03.mp3` | 朋友 | péng you | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353278/mandario/course-audio/word-gemini-a48233475f919b384fd4d527.mp3 |
| `entries/picture-people-04.mp3` | 同学 | tóng xué | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353283/mandario/course-audio/word-gemini-02961e9d003f72ee837d59a1.mp3 |
| `entries/picture-drinks-01.mp3` | 茶 | chá | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353278/mandario/course-audio/word-gemini-e7cbc8f4ad00543c208de326.mp3 |
| `entries/picture-drinks-02.mp3` | 咖啡 | kā fēi | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353289/mandario/course-audio/word-gemini-a39a816908b913e9017b64c5.mp3 |
| `entries/picture-drinks-03.mp3` | 一杯茶 | yì bēi chá | Queue Gemini |
| `entries/picture-drinks-04.mp3` | 一杯咖啡 | yì bēi kā fēi | Queue Gemini |
| `entries/picture-colours-01.mp3` | 红色 | hóng sè | Queue Gemini |
| `entries/picture-colours-02.mp3` | 绿色 | lǜ sè | Queue Gemini |
| `entries/picture-colours-03.mp3` | 自行车 | zì xíng chē | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353288/mandario/course-audio/word-gemini-c254d27f79c018cb9859f2a3.mp3 |
| `entries/picture-colours-04.mp3` | 红色的自行车 | hóng sè de zì xíng chē | Queue Gemini |
| `entries/picture-position-01.mp3` | 苹果 | píng guǒ | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353281/mandario/course-audio/word-gemini-46812a3367b4fc3002a57e89.mp3 |
| `entries/picture-position-02.mp3` | 这个苹果 | zhè ge píng guǒ | Queue Gemini |
| `entries/picture-position-03.mp3` | 那个苹果 | nà ge píng guǒ | Queue Gemini |
| `entries/picture-position-04.mp3` | 桌子 | zhuō zi | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353281/mandario/course-audio/word-gemini-0f96c4a190fc21d5f6af73ca.mp3 |
| `entries/picture-actions-01.mp3` | 写字 | xiě zì | Queue Gemini |
| `entries/picture-actions-02.mp3` | 看书 | kàn shū | Queue Gemini |
| `entries/picture-actions-03.mp3` | 在写字 | zài xiě zì | Queue Gemini |
| `entries/picture-actions-04.mp3` | 在看书 | zài kàn shū | Queue Gemini |

## Chapter and final quiz playback

- Copy `entries/picture-people-02.mp3` to `picture-people-practice.mp3` for 学生. Ready.
- Copy `entries/picture-drinks-01.mp3` to `picture-drinks-practice.mp3` for 茶. Ready.
- Copy `entries/picture-colours-03.mp3` to `picture-colours-practice.mp3` for 自行车. Ready.
- Copy `entries/picture-position-01.mp3` to `picture-position-practice.mp3` for 苹果. Ready.
- Copy `entries/picture-actions-01.mp3` to `picture-actions-practice.mp3` for 写字. Awaiting Gemini.

The final quiz uses the ready practice clips for people, drinks, objects and position. After all entries in a chapter are ready, assemble its recording in display order and add measured cues in lib/chinese-number-audio-cues.ts. Clear the resolved pending entries and practices in lib/mini-course-catalog.ts.

## Verified Gemini batch publication

- `entries/picture-drinks-03.mp3` · 一杯茶 · Gemini batch 186 · `a615987116f5a2cd4165743281f0f0bf54988995835b58a113f4e5a306ba22a9`
- `entries/picture-drinks-04.mp3` · 一杯咖啡 · Gemini batch 185 · `ddaaef9cf9bd7cb9d2226821d9ef6bb3a0270a34ca840cf058c03c4e12b3246b`
- `entries/picture-colours-04.mp3` · 红色的自行车 · Gemini batch 185 · `ef9a9fa219045d2e1e6b5bc763ff76e9aaa409f486225a1fe0e9bfe38122d775`
- `entries/picture-position-02.mp3` · 这个苹果 · Gemini batch 185 · `4fff0be8f7ed18051f864523cdcef5431c1adea0e3b86d10b95b0c72849e19a4`
- `entries/picture-position-03.mp3` · 那个苹果 · Gemini batch 185 · `25d44f114abf876023830e6665d83d45208cd0c0b6124e79362e237ce457c814`

## Verified Gemini batch publication

- `entries/picture-actions-02.mp3` · 看书 · reused Gemini recording from `public/mini-courses/chinese-homophones/entries/homophones-shu-03.mp3` · `dab8a2f91d3680b82b7fba95351a50b5180eda04dc8b57ed2682e3fdc66972b6`
