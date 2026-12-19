# Money and Shopping audio

Reuse the exact Gemini takes below. Add the remaining entries to the latest main-lesson Gemini batch after checking the newest staged and published takes. Use Standard Mandarin, consistent voice and a single reading per target. Keep the contextual tones and light syllables listed in the course.

| File | Script | Pinyin | Source or action |
| --- | --- | --- | --- |
| `entries/shop-prices-01.mp3` | 钱 | qián | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353170/mandario/course-audio/hsk-1/word-gemini-c75ad64a66ea48eb4a255d87.mp3 |
| `entries/shop-prices-02.mp3` | 多少钱 | duō shao qián | Reused Gemini from `tmp/listening/sentences/conversations-033-aligned-candidates-v2/127.mp3` |
| `entries/shop-prices-03.mp3` | 这个多少钱 | zhè ge duō shao qián | Queue Gemini |
| `entries/shop-prices-04.mp3` | 二十块 | èr shí kuài | Queue Gemini |
| `entries/shop-prices-05.mp3` | 三十五元 | sān shí wǔ yuán | public/mini-courses/chinese-numbers/entries/everyday-04.mp3 |
| `entries/shop-compare-01.mp3` | 贵 | guì | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353282/mandario/course-audio/word-gemini-f69754aeb1e5151328e8a45d.mp3 |
| `entries/shop-compare-02.mp3` | 便宜 | pián yi | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353288/mandario/course-audio/word-gemini-b3dcecf1a0c51cc360547fe6.mp3 |
| `entries/shop-compare-03.mp3` | 价格 | jià gé | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353224/mandario/course-audio/hsk-4/word-gemini-290f6f15173623c9ddf0dfb8.mp3 |
| `entries/shop-compare-04.mp3` | 能便宜一点吗 | néng pián yi yì diǎn ma | Queue Gemini |
| `entries/shop-compare-05.mp3` | 这件比那件贵 | zhè jiàn bǐ nà jiàn guì | Queue Gemini |
| `entries/shop-quantities-01.mp3` | 裤子 | kù zi | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353292/mandario/course-audio/word-gemini-caf2e3d269eea664902fd0b7.mp3 |
| `entries/shop-quantities-02.mp3` | 裙子 | qún zi | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353204/mandario/course-audio/hsk-3/word-gemini-1e9a8f46eeab4a1e8976816d.mp3 |
| `entries/shop-quantities-03.mp3` | 两条裤子 | liǎng tiáo kù zi | Queue Gemini |
| `entries/shop-quantities-04.mp3` | 一件衣服 | yí jiàn yī fu | Reused Gemini from `tmp/listening/sentences/conversations-168-aligned-candidates-v2/138.mp3` |
| `entries/shop-quantities-05.mp3` | 有大一点的吗 | yǒu dà yì diǎn de ma | Queue Gemini |
| `entries/shop-discounts-01.mp3` | 打折 | dǎ zhé | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353295/mandario/course-audio/word-gemini-e27a99fad266bf1134e6cca0.mp3 |
| `entries/shop-discounts-02.mp3` | 打折吗 | dǎ zhé ma | Queue Gemini |
| `entries/shop-discounts-03.mp3` | 打八折 | dǎ bā zhé | Queue Gemini |
| `entries/shop-discounts-04.mp3` | 打五折 | dǎ wǔ zhé | Queue Gemini |
| `entries/shop-discounts-05.mp3` | 半价 | bàn jià | Queue Gemini |
| `entries/shop-payment-01.mp3` | 现金 | xiàn jīn | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353224/mandario/course-audio/hsk-4/word-gemini-26a1dcbba268cb26d705e351.mp3 |
| `entries/shop-payment-02.mp3` | 付款 | fù kuǎn | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353224/mandario/course-audio/hsk-4/word-gemini-83c5244cb59a87c71753d494.mp3 |
| `entries/shop-payment-03.mp3` | 一共多少钱 | yí gòng duō shao qián | Queue Gemini |
| `entries/shop-payment-04.mp3` | 可以用现金吗 | kě yǐ yòng xiàn jīn ma | Queue Gemini |
| `entries/shop-payment-05.mp3` | 扫码付款 | sǎo mǎ fù kuǎn | Queue Gemini |

12 examples are available locally. 13 exact scripts are in the latest batch queue. The staged 多少钱 and 一件衣服 assets match their provenance checksums and decode. Review spoken delivery before release.

## Chapter and final quiz playback

- Copy `entries/shop-prices-01.mp3` to `shop-prices-practice.mp3` for 钱. Ready.
- Copy `entries/shop-compare-02.mp3` to `shop-compare-practice.mp3` for 便宜. Ready.
- Copy `entries/shop-quantities-01.mp3` to `shop-quantities-practice.mp3` for 裤子. Ready.
- Copy `entries/shop-discounts-01.mp3` to `shop-discounts-practice.mp3` for 打折. Ready.
- Copy `entries/shop-payment-01.mp3` to `shop-payment-practice.mp3` for 现金. Ready.

The final quiz uses the ready practice clips for prices, comparisons, discounts and paying. After all entries in a chapter are ready, assemble its recording in display order and add measured cues in lib/chinese-number-audio-cues.ts. Clear the resolved pending entries and practices in lib/mini-course-catalog.ts.
