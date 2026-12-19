# Time and Dates audio

The script is `content/course/mini-courses/time-and-dates.json`. Paths below are relative to `public/mini-courses/time-and-dates/`. All 33 individual entries, five chapter sequences, and five practice clips are checked in and enabled. Each practice clip is a copy of its corresponding individual entry.

Sequence cue offsets are defined in `lib/chinese-number-audio-cues.ts`. The calendar sequence uses 350 ms gaps. If an entry changes, rebuild its chapter sequence in script order, measure the new cue offsets, and verify highlighting at both speeds. The publication records below distinguish newly published clips from the previously reused recordings.

| File | Script | Reading or source | Action |
| --- | --- | --- | --- |
| `entries/clock-01.mp3` | 点 | diǎn | [Reuse Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353279/mandario/course-audio/word-gemini-7d30ab257f3f8e0bb3c0eabb.mp3) |
| `entries/clock-02.mp3` | 几点 | jǐ diǎn | Published (Gemini batch 192) |
| `entries/clock-03.mp3` | 两点半 | liǎng diǎn bàn | Reuse Gemini from `public/mini-courses/chinese-numbers/entries/everyday-03.mp3` |
| `entries/clock-04.mp3` | 八点十分 | bā diǎn shí fēn | Published (Gemini batch 192) |
| `entries/clock-05.mp3` | 分钟 | fēn zhōng | [Reuse Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353285/mandario/course-audio/word-gemini-d13b5b0217730ea7a9752ee3.mp3) |
| `clock-practice.mp3` | 两点半 | entries/clock-03.mp3 | Copy |
| `clock-examples.mp3` | 点。几点。两点半。八点十分。分钟。 | Chapter entries | Assembled |
| `entries/weekdays-01.mp3` | 昨天 | zuó tiān | [Reuse Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353280/mandario/course-audio/word-gemini-3f6996f01131cc0fef57c486.mp3) |
| `entries/weekdays-02.mp3` | 今天 | jīn tiān | [Reuse Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353279/mandario/course-audio/word-gemini-191cbb9ddd31263a85b263d3.mp3) |
| `entries/weekdays-03.mp3` | 明天 | míng tiān | [Reuse Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353279/mandario/course-audio/word-gemini-d12c191a0c9f1f80302278e7.mp3) |
| `entries/weekdays-04.mp3` | 星期一 | xīng qī yī | Published (Gemini batch 192) |
| `entries/weekdays-05.mp3` | 星期天 | xīng qī tiān | Reuse Gemini from `tmp/listening/sentences/conversations-019-aligned-candidates-v2/122.mp3` |
| `entries/weekdays-06.mp3` | 周末 | zhōu mò | [Reuse Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353290/mandario/course-audio/word-gemini-c9e27518fcde2da25cce2aa5.mp3) |
| `weekdays-practice.mp3` | 昨天 | entries/weekdays-01.mp3 | Copy |
| `weekdays-examples.mp3` | 昨天。今天。明天。星期一。星期天。周末。星期。星期二。星期三。星期四。星期五。星期六。星期日。 | Chapter entries | Assembled |
| `entries/calendar-01.mp3` | 年 | nián | [Reuse Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353279/mandario/course-audio/word-gemini-71315fdcc103a14a280a44a9.mp3) |
| `entries/calendar-02.mp3` | 月 | yuè | [Reuse Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353279/mandario/course-audio/word-gemini-9d0c63232f1e8381fea3e6f2.mp3) |
| `entries/calendar-03.mp3` | 号 | hào | [Reuse Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353279/mandario/course-audio/word-gemini-89fa6c64b7aa89142fbe1eb1.mp3) |
| `entries/calendar-04.mp3` | 日 | rì | [Reuse Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353290/mandario/course-audio/word-gemini-cf4e4087a6e5951208e7b293.mp3) |
| `entries/calendar-05.mp3` | 二月十二日 | èr yuè shí èr rì | Reuse Gemini from `public/mini-courses/chinese-numbers/entries/everyday-02.mp3` |
| `calendar-practice.mp3` | 月 | entries/calendar-02.mp3 | Copy |
| `calendar-examples.mp3` | 年。月。号。日。二月十二日。 | Chapter entries | Assembled |
| `entries/birthdays-01.mp3` | 生日 | shēng rì | [Reuse Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353289/mandario/course-audio/word-gemini-a9fb5323a470536a51108f8a.mp3) |
| `entries/birthdays-02.mp3` | 几月几号 | jǐ yuè jǐ hào | Published (reviewed mini-course clips (`35b693a0`)) |
| `entries/birthdays-03.mp3` | 五月三号 | wǔ yuè sān hào | Published (Gemini batch 192) |
| `entries/birthdays-04.mp3` | 生日快乐 | shēng rì kuài lè | Published (Gemini batch 192) |
| `birthdays-practice.mp3` | 生日 | entries/birthdays-01.mp3 | Copy |
| `birthdays-examples.mp3` | 生日。几月几号。五月三号。生日快乐。 | Chapter entries | Assembled |
| `entries/meetings-01.mp3` | 上午 | shàng wǔ | [Reuse Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353283/mandario/course-audio/word-gemini-264490f457593525675a7ef9.mp3) |
| `entries/meetings-02.mp3` | 中午 | zhōng wǔ | [Reuse Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353283/mandario/course-audio/word-gemini-58dd39e0f912c5fb1fbf8e7d.mp3) |
| `entries/meetings-03.mp3` | 下午 | xià wǔ | [Reuse Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353283/mandario/course-audio/word-gemini-6b1ded59993f126e985cc942.mp3) |
| `entries/meetings-04.mp3` | 晚上 | wǎn shang | [Reuse Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353283/mandario/course-audio/word-gemini-82f2cd4e99b755710d5933e9.mp3) |
| `entries/meetings-05.mp3` | 见面 | jiàn miàn | [Reuse Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353280/mandario/course-audio/word-gemini-94f98bf31db773162c457121.mp3) |
| `entries/meetings-06.mp3` | 明天下午三点见 | míng tiān xià wǔ sān diǎn jiàn | Published (Gemini batch 192) |
| `meetings-practice.mp3` | 下午 | entries/meetings-03.mp3 | Copy |
| `meetings-examples.mp3` | 上午。中午。下午。晚上。见面。明天下午三点见。 | Chapter entries | Assembled |

## Expanded weekdays vocabulary

| File | Script | Pinyin | Source or action |
| --- | --- | --- | --- |
| `entries/weekdays-07.mp3` | 星期 | xīng qī | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353171/mandario/course-audio/hsk-1/word-gemini-90c8e169b2d268dcbbae115b.mp3 |
| `entries/weekdays-08.mp3` | 星期二 | xīng qī èr | Published (Gemini batch 179) |
| `entries/weekdays-09.mp3` | 星期三 | xīng qī sān | Published (Gemini batch 192) |
| `entries/weekdays-10.mp3` | 星期四 | xīng qī sì | Published (Gemini batch 179) |
| `entries/weekdays-11.mp3` | 星期五 | xīng qī wǔ | Published (Gemini batch 192) |
| `entries/weekdays-12.mp3` | 星期六 | xīng qī liù | Published (Gemini batch 179) |
| `entries/weekdays-13.mp3` | 星期日 | xīng qī rì | Published (Gemini batch 179) |

## Verified recording publication

- `entries/clock-02.mp3` · 几点 · Gemini batch 192 · `e17684e4c10fc69fb8200febae8f153ddadae08c373cc281c2a7a54389ee7823`
- `entries/clock-04.mp3` · 八点十分 · Gemini batch 192 · `534ae43e6ac88b0104fc854599bd61e6d8109d209fce9fafe4568a11c95ecdf7`
- `entries/weekdays-04.mp3` · 星期一 · Gemini batch 192 · `3019289e9345235d20fdadadd7005d0a797bcc2cfc3552d3cc79b9747b65871c`
- `entries/birthdays-02.mp3` · 几月几号 · reviewed mini-course clips (`35b693a0`) · `9f50c6fdd11c7fa1f50523e4e7aba0e9f4c72d6855debda965d0ecb2be6d92ba`
- `entries/birthdays-03.mp3` · 五月三号 · Gemini batch 192 · `36be2ed9dbae6933f85301b5724438cf2dec7bf1b50abcf19603bfa5ae959e05`
- `entries/birthdays-04.mp3` · 生日快乐 · Gemini batch 192 · `9005479546695bafe88934afce3e135d03aa98e34a83a45c110f52126a2a1f13`
- `entries/meetings-06.mp3` · 明天下午三点见 · Gemini batch 192 · `6f1ccacb1a2093fe77739137c5b7c6de9155008076cd99a3ab39a305584e4c96`
- `entries/weekdays-08.mp3` · 星期二 · Gemini batch 179 · `eab91ace8b434858a43e72b80884fbcadc9ba6370f84916665636b1f661559ab`
- `entries/weekdays-09.mp3` · 星期三 · Gemini batch 192 · `4ed54ba726c173a31fcf479c9b04febbcb247be1e4db19b8d324d02ffc7c7fdd`
- `entries/weekdays-10.mp3` · 星期四 · Gemini batch 179 · `39e4301abafac9e7673e7aca32882b97be5f962a1931545c3e994aae6350962e`
- `entries/weekdays-11.mp3` · 星期五 · Gemini batch 192 · `d704652352c3371a12863f4713ed105bcff9586a02abb093ad56df38e17f6699`
- `entries/weekdays-12.mp3` · 星期六 · Gemini batch 179 · `507bda89101405d2c8f93461c046bb1c71b78b2fb87bae740dc5cb3ae26e48b2`
- `entries/weekdays-13.mp3` · 星期日 · Gemini batch 179 · `b1d1458d2207c05062e712fbbbcf3983e6ff4dacf5f504b4ce1e66236a42ba25`
