# Ongoing main-lesson Gemini batches · Chinese Tones

Add missing words to the ongoing main-lesson Gemini batches, in the next requests with spare capacity. Keep the current lesson order and existing retakes. Do not interrupt an active request or start a separate run. Use content/course/mini-courses/chinese-tones.json as the source of truth. Keep the examples, order, and questions unchanged. Target public/mini-courses/chinese-tones/ on web and Expo.

Cover all 44 playback targets below. The first pass found 22 exact-text candidates and 10 words to queue. Six practice prompts reuse entries and six sequences are assembled from them. Search newer Gemini manifests and staged takes before filling spare request capacity. Candidates are exact text matches in course manifests, pending listening review. Generate only missing or rejected takes. Record only the Hanzi, once, in clear natural Standard Mandarin. No definitions or instructions. Check the tone of each isolated syllable, light endings, low third tones and spoken changes in the last chapter against the readings. Keep a consistent voice, pace and volume. Reuse the six matching entries for the quiz prompts.

Build each chapter sequence from its checked entries with consistent pauses. Add actual start times to the shared cue table in lib/chinese-number-audio-cues.ts. Set tonesCourse.audioRoot in lib/mini-course-catalog.ts to /mini-courses/chinese-tones only after all files decode and match. Verify all targets, highlights at both speeds, chapter switches and prompts on web and Expo. Follow the project audio publishing workflow and record results here.

## Next main-lesson batch

Every mini-course recording must use Gemini audio. Verify Gemini provenance before reusing any individual example or practice prompt. Build full chapter sequences only from verified Gemini recordings and keep their source references. Treat missing clips and clips of non-Gemini or unverified origin as queue candidates. Reuse a verified exact Gemini match before requesting a replacement.

The supplemental queue is `tmp/listening/sentences/chinese-tones-spare-capacity-queue.json`. Fill spare capacity in the latest open Mandario Gemini batch, whichever lesson or course it covers, after placing its scheduled lines and retakes. If the request has already been submitted, use the next open batch. Apply the same rule to future missing audio. Skip entries with verified exact recordings or an outstanding request. Keep each mini-course mapping with its saved take for publishing through the correct manifest.

The HSK 1 release contains a newer Gemini take for 一杯 from `conversations-143-aligned-candidates-v2/104.mp3`. Its bytes match the release-review digest and it passed the transcript and automated contour screens. Hold it for listening review of yì bēi. The latest HSK 1 isolated 麻 and 骂 retakes are also available in the project 2 R2 receipt for comparison with the original candidates.

Batch `conversations-161/gemini-v1` returned the nine remaining candidates alongside HSK 1 lesson lines and 怕 for Mastering Pinyin. The candidate cuts and transcript results are in `tmp/listening/sentences/conversations-161-mini-candidates/`. The 44 candidate files and measured sequence cues are staged in `tmp/listening/chinese-tones-review/`. Keep these items out of any new request while listening review is pending. Queue only rejected takes for a later regular batch.

| Relative file | Mandarin | Spoken reading | Next action |
|---|---|---|---|
| `entries/four-tones-01.mp3` | 妈 | mā | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797479514/mandario/course-audio/hello-tone-gemini-2b29d3c49b762bd24e4055b9.mp3) |
| `entries/four-tones-02.mp3` | 麻 | má | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797479512/mandario/course-audio/hello-tone-gemini-8541ae3959e585c116368b33.mp3) |
| `entries/four-tones-03.mp3` | 马 | mǎ | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797479514/mandario/course-audio/hello-tone-gemini-a8c651e398bbb19c4bec9f90.mp3) |
| `entries/four-tones-04.mp3` | 骂 | mà | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797479512/mandario/course-audio/hello-tone-gemini-328e81e972ec168cfcde8ac9.mp3) |
| `four-tones-examples.mp3` | 妈。麻。马。骂。 | Keep a short pause between words | Assemble verified entries in order and save start times |
| `four-tones-practice.mp3` | 马 | mǎ | Reuse verified entries/four-tones-03.mp3 |
| `entries/level-rising-01.mp3` | 汤 | tāng | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353250/mandario/course-audio/hsk-4/word-gemini-e7fbef89b45681985dee5950.mp3) |
| `entries/level-rising-02.mp3` | 糖 | táng | Queue for Gemini |
| `entries/level-rising-03.mp3` | 花 | huā | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353293/mandario/course-audio/word-gemini-53081726a8d20c7ee363abf7.mp3) |
| `entries/level-rising-04.mp3` | 滑 | huá | Queue for Gemini |
| `entries/level-rising-05.mp3` | 珠 | zhū | Queue for Gemini |
| `entries/level-rising-06.mp3` | 竹 | zhú | Queue for Gemini |
| `level-rising-examples.mp3` | 汤。糖。花。滑。珠。竹。 | Keep a short pause between words | Assemble verified entries in order and save start times |
| `level-rising-practice.mp3` | 汤 | tāng | Reuse verified entries/level-rising-01.mp3 |
| `entries/low-01.mp3` | 米 | mǐ | Queue for Gemini |
| `entries/low-02.mp3` | 好 | hǎo | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353276/mandario/course-audio/word-gemini-175f55e612805ab2a6c93e13.mp3) |
| `entries/low-03.mp3` | 老师 | lǎo shī | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353277/mandario/course-audio/word-gemini-c9d391f6170a948017ac012e.mp3) |
| `entries/low-04.mp3` | 旅行 | lǚ xíng | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353252/mandario/course-audio/hsk-4/word-gemini-0d203f89c078ab43e0ff9304.mp3) |
| `entries/low-05.mp3` | 米饭 | mǐ fàn | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353278/mandario/course-audio/word-gemini-dd790aeda474eea745fd377a.mp3) |
| `low-examples.mp3` | 米。好。老师。旅行。米饭。 | Keep a short pause between words | Assemble verified entries in order and save start times |
| `low-practice.mp3` | 米饭 | mǐ fàn | Reuse verified entries/low-05.mp3 |
| `entries/falling-01.mp3` | 买 | mǎi | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353281/mandario/course-audio/word-gemini-8834bda4dde552af0152b5fc.mp3) |
| `entries/falling-02.mp3` | 卖 | mài | Queue for Gemini |
| `entries/falling-03.mp3` | 笔 | bǐ | Queue for Gemini |
| `entries/falling-04.mp3` | 必 | bì | Queue for Gemini |
| `entries/falling-05.mp3` | 小 | xiǎo | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353173/mandario/course-audio/hsk-1/word-gemini-ac8d32c8f73093d8dce68ca2.mp3) |
| `entries/falling-06.mp3` | 笑 | xiào | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353290/mandario/course-audio/word-gemini-f45b60036f50c0283b1d9112.mp3) |
| `falling-examples.mp3` | 买。卖。笔。必。小。笑。 | Keep a short pause between words | Assemble verified entries in order and save start times |
| `falling-practice.mp3` | 卖 | mài | Reuse verified entries/falling-02.mp3 |
| `entries/neutral-01.mp3` | 妈妈 | mā ma | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353280/mandario/course-audio/word-gemini-52b882618eac5826d7d102d6.mp3) |
| `entries/neutral-02.mp3` | 爸爸 | bà ba | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353280/mandario/course-audio/word-gemini-0daa7ab1673e4791453851a7.mp3) |
| `entries/neutral-03.mp3` | 姐姐 | jiě jie | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353286/mandario/course-audio/word-gemini-6c2a93aa15361c8177527196.mp3) |
| `entries/neutral-04.mp3` | 朋友 | péng you | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353278/mandario/course-audio/word-gemini-a48233475f919b384fd4d527.mp3) |
| `entries/neutral-05.mp3` | 弟弟 | dì di | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353286/mandario/course-audio/word-gemini-9188233af3732ee0dd863e02.mp3) |
| `neutral-examples.mp3` | 妈妈。爸爸。姐姐。朋友。弟弟。 | Keep a short pause between words | Assemble verified entries in order and save start times |
| `neutral-practice.mp3` | 朋友 | péng you | Reuse verified entries/neutral-04.mp3 |
| `entries/changes-01.mp3` | 你好 | ní hǎo | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353276/mandario/course-audio/word-gemini-5fcba7d88ffac8856d7efe37.mp3) |
| `entries/changes-02.mp3` | 很好 | hén hǎo | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797478452/mandario/course-audio/hello-gemini-353230dcde3a0227229fe198.mp3) |
| `entries/changes-03.mp3` | 不是 | bú shì | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797480747/mandario/course-audio/lesson04-gemini-carryover-female-14.mp3) |
| `entries/changes-04.mp3` | 不忙 | bù máng | Check and reuse [Gemini candidate](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797480747/mandario/course-audio/lesson04-gemini-carryover-female-13.mp3) |
| `entries/changes-05.mp3` | 一杯 | yì bēi | Check and reuse the newer HSK 1 Gemini candidate |
| `entries/changes-06.mp3` | 一份 | yí fèn | Queue for Gemini |
| `changes-examples.mp3` | 你好。很好。不是。不忙。一杯。一份。 | Keep a short pause between words | Assemble verified entries in order and save start times |
| `changes-practice.mp3` | 不是 | bú shì | Reuse verified entries/changes-03.mp3 |

## Published chapter practice

- `four-tones-practice.mp3` and `entries/four-tones-03.mp3` reuse the exact Gemini take already in the final quiz. SHA-256 `a8c651e398bbb19c4bec9f90b8b47dce0791dc1929934a12f82e4003be7581e2`.
- `level-rising-practice.mp3` and `entries/level-rising-01.mp3` reuse the exact Gemini take already in the final quiz. SHA-256 `e7fbef89b45681985dee5950013b4c052d64a382f37a980d697c62237c4cad8a`.
- `low-practice.mp3` and `entries/low-05.mp3` reuse the exact Gemini take already in the final quiz. SHA-256 `dd790aeda474eea745fd377a9b2e8d116612633cfc1f750ece589d393ba51d43`.
- `neutral-practice.mp3` and `entries/neutral-04.mp3` reuse the exact Gemini take already in the final quiz. SHA-256 `a48233475f919b384fd4d527c054909142f91066e7f01bbb43bcbbefb3fa58f8`.

The other staged tone cuts still require listening review before release.

## Verified Gemini batch publication

- `entries/four-tones-01.mp3` · 妈 · reused Gemini recording from `public/mini-courses/mastering-pinyin/entries/syllables-01.mp3` · `2b29d3c49b762bd24e4055b93d970ea5ffd1a1df5d974dc4bdf6ae469043ae16`
- `entries/low-02.mp3` · 好 · reused Gemini recording from `public/mini-courses/mastering-pinyin/entries/syllables-05.mp3` · `175f55e612805ab2a6c93e13919260e8ec2c9f5f2126f57050e6fff6c542d903`
- `entries/low-03.mp3` · 老师 · reused Gemini recording from `public/mini-courses/chinese-without-translation/entries/picture-people-01.mp3` · `c9d391f6170a948017ac012e097a048a678dc0eeb7810e72ee3d597d6a48965a`
- `entries/falling-01.mp3` · 买 · reused Gemini recording from `public/mini-courses/mastering-pinyin/entries/glides-01.mp3` · `8834bda4dde552af0152b5fc6aa83aad3cd586fdd4b9b133fce58ffb27b72fce`
- `entries/falling-05.mp3` · 小 · reused Gemini recording from `public/mini-courses/mastering-pinyin/entries/front-06.mp3` · `ac8d32c8f73093d8dce68ca22cdb68bd06fa6bda18b2b3fec05ce60db3c91221`
- `entries/falling-06.mp3` · 笑 · reused Gemini recording from `public/mini-courses/chinese-internet-slang/entries/slang-laughter-02.mp3` · `f45b60036f50c0283b1d9112299cf94968978d180674fb789fdd3adb6234ad0a`
- `entries/neutral-01.mp3` · 妈妈 · reused Gemini recording from `public/mini-courses/family-and-relationships/entries/family-household-03.mp3` · `52b882618eac5826d7d102d6d8cd880f5d7b21cd4713a6e2c39ea2203f117e1f`
- `entries/neutral-02.mp3` · 爸爸 · reused Gemini recording from `public/mini-courses/family-and-relationships/entries/family-household-02.mp3` · `0daa7ab1673e4791453851a7b94f2a802c6dcc444565e2348153a012aad0d083`
- `entries/neutral-03.mp3` · 姐姐 · reused Gemini recording from `public/mini-courses/family-and-relationships/entries/family-siblings-02.mp3` · `6c2a93aa15361c8177527196008bec0296176a6ec36e1b6a935962e58c71f18b`
- `entries/neutral-05.mp3` · 弟弟 · reused Gemini recording from `public/mini-courses/family-and-relationships/entries/family-siblings-03.mp3` · `9188233af3732ee0dd863e02486aa324172ae8b65896a848597029bfdc0778c4`
- `entries/changes-01.mp3` · 你好 · reused Gemini recording from `public/mini-courses/everyday-chinese-expressions/entries/expressions-greet-01.mp3` · `5fcba7d88ffac8856d7efe373075df55bbabcdd619e09e8ce88c7dc9484b5afb`

## Verified Gemini batch publication

- `entries/four-tones-02.mp3` · 麻 · reused Gemini recording from `course/hsk-1/60e18da2c05685e1d3326c07ee75792a1c9ebf9b1081bf62633456fa92043f6d.mp3` · `60e18da2c05685e1d3326c07ee75792a1c9ebf9b1081bf62633456fa92043f6d`
- `entries/four-tones-04.mp3` · 骂 · reused Gemini recording from `course/hsk-1/d927b07f4c864f7aa7d32a7ea04a09dfdfcdbdf19a84d2228b3ef344890c92c4.mp3` · `d927b07f4c864f7aa7d32a7ea04a09dfdfcdbdf19a84d2228b3ef344890c92c4`
- `entries/level-rising-05.mp3` · 珠 · reused Gemini recording from `batch 161, transcript and level contour verified` · `16e981f3e4cae6b25a6a845394d73b8146ac7adeea1512e316c2b1df4c07d797`
- `entries/low-04.mp3` · 旅行 · reused Gemini recording from `https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353252/mandario/course-audio/hsk-4/word-gemini-0d203f89c078ab43e0ff9304.mp3` · `0d203f89c078ab43e0ff93042d6ac0dd529408588daa54133d50dc1c9c9fe5e4`
- `entries/changes-04.mp3` · 不忙 · reused Gemini recording from `course/elementary-1/82c089269ef846799f61a49dc874e1113bd2949635603acf3b0ba776a0d4ca99.mp3` · `82c089269ef846799f61a49dc874e1113bd2949635603acf3b0ba776a0d4ca99`

## Verified Gemini batch publication

- `entries/level-rising-03.mp3` · 花 · reused Gemini recording from `course/elementary-1/53081726a8d20c7ee363abf7f09d8bb49a739247ee67f49deb719cea290b87dc.mp3` · `53081726a8d20c7ee363abf7f09d8bb49a739247ee67f49deb719cea290b87dc`
- `entries/changes-03.mp3` · 不是 · reused Gemini recording from `course/elementary-1/a8cbb9aac0c4437dcf5b4ebed7e235d39a4e4d8b5b6f9c749ac670197fb50bfe.mp3` · `a8cbb9aac0c4437dcf5b4ebed7e235d39a4e4d8b5b6f9c749ac670197fb50bfe`
- `entries/changes-05.mp3` · 一杯 · reused Gemini recording from `course/hsk-1/abd3786b26c612fccde14c33ea90188579c2d09574797d5fba1c370e33aa1d41.mp3` · `abd3786b26c612fccde14c33ea90188579c2d09574797d5fba1c370e33aa1d41`

## Verified Gemini batch publication

- `entries/changes-02.mp3` · 很好 · Gemini batch 192 · `87cfb8fe68f7a48c3cf25271db0936a760db7b20cd01b6b4d1af093aec3000fd`
- `entries/changes-06.mp3` · 一份 · Gemini batch 192 · `cbb9c1c096dd72cb1c2bdc7f57e4c3753ffac815f1d70fd18b7bf7c1f66ad0d6`
