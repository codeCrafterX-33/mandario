# Asking for Directions audio

Reuse the exact Gemini takes below. Add the remaining entries to the latest main-lesson Gemini batch after checking the newest staged and published takes. Use Standard Mandarin, consistent voice and a single reading per target. Keep the contextual tones and light syllables listed in the course.

| File | Script | Pinyin | Source or action |
| --- | --- | --- | --- |
| `entries/directions-places-01.mp3` | 银行 | yín háng | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353291/mandario/course-audio/word-gemini-d4d2f01ca2f951318ba29dcd.mp3 |
| `entries/directions-places-02.mp3` | 医院 | yī yuàn | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353174/mandario/course-audio/hsk-1/word-gemini-371d5d851b0d52047ca9b4aa.mp3 |
| `entries/directions-places-03.mp3` | 附近 | fù jìn | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353200/mandario/course-audio/hsk-3/word-gemini-41aad05e68207cadf1dd4662.mp3 |
| `entries/directions-places-04.mp3` | 地铁站在哪里 | dì tiě zhàn zài nǎ lǐ | Queue Gemini |
| `entries/directions-places-05.mp3` | 附近有银行吗 | fù jìn yǒu yín háng ma | Queue Gemini |
| `entries/directions-location-01.mp3` | 右边 | yòu biān | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353189/mandario/course-audio/hsk-2/word-gemini-18f98ac8e265a580b2e5e313.mp3 |
| `entries/directions-location-02.mp3` | 旁边 | páng biān | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353285/mandario/course-audio/word-gemini-67b14ff6d5d963dd686cba3d.mp3 |
| `entries/directions-location-03.mp3` | 对面 | duì miàn | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353296/mandario/course-audio/word-gemini-bebb10189a9764aada5a694f.mp3 |
| `entries/directions-location-04.mp3` | 左边 | zuǒ biān | Queue Gemini |
| `entries/directions-location-05.mp3` | 学校在医院旁边 | xué xiào zài yī yuàn páng biān | Queue Gemini |
| `entries/directions-turns-01.mp3` | 走 | zǒu | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353285/mandario/course-audio/word-gemini-85f2086153a62d999dac025b.mp3 |
| `entries/directions-turns-02.mp3` | 一直走 | yì zhí zǒu | Queue Gemini |
| `entries/directions-turns-03.mp3` | 往左拐 | wǎng zuǒ guǎi | Queue Gemini |
| `entries/directions-turns-04.mp3` | 往右拐 | wǎng yòu guǎi | Queue Gemini |
| `entries/directions-turns-05.mp3` | 到路口往右拐 | dào lù kǒu wǎng yòu guǎi | Queue Gemini |
| `entries/directions-distance-01.mp3` | 远 | yuǎn | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353285/mandario/course-audio/word-gemini-95fe6e901111e2cea9e27bb9.mp3 |
| `entries/directions-distance-02.mp3` | 近 | jìn | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353285/mandario/course-audio/word-gemini-e941883c907c60e65027a38f.mp3 |
| `entries/directions-distance-03.mp3` | 公里 | gōng lǐ | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353298/mandario/course-audio/word-gemini-0ba29c049433233b87b5b815.mp3 |
| `entries/directions-distance-04.mp3` | 离这里远吗 | lí zhè lǐ yuǎn ma | Queue Gemini |
| `entries/directions-distance-05.mp3` | 要走多久 | yào zǒu duō jiǔ | Queue Gemini |
| `entries/directions-transport-01.mp3` | 地铁 | dì tiě | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353290/mandario/course-audio/word-gemini-4642979b856302fb2c5f264b.mp3 |
| `entries/directions-transport-02.mp3` | 出租车 | chū zū chē | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353179/mandario/course-audio/hsk-1/word-gemini-5d49f1d00b42189b3780debb.mp3 |
| `entries/directions-transport-03.mp3` | 火车站 | huǒ chē zhàn | https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353179/mandario/course-audio/hsk-1/word-gemini-4eb7c6a3e407d0ddcc1affda.mp3 |
| `entries/directions-transport-04.mp3` | 坐地铁 | zuò dì tiě | Queue Gemini |
| `entries/directions-transport-05.mp3` | 怎么去火车站 | zěn me qù huǒ chē zhàn | Queue Gemini |

## Chapter and final quiz playback

- Copy `entries/directions-places-02.mp3` to `directions-places-practice.mp3` for 医院. Ready.
- Copy `entries/directions-location-01.mp3` to `directions-location-practice.mp3` for 右边. Ready.
- Copy `entries/directions-turns-01.mp3` to `directions-turns-practice.mp3` for 走. Ready.
- Copy `entries/directions-distance-03.mp3` to `directions-distance-practice.mp3` for 公里. Ready.
- Copy `entries/directions-transport-02.mp3` to `directions-transport-practice.mp3` for 出租车. Ready.

The final quiz uses the ready practice clips for places, positions, distance and transport. After all entries in a chapter are ready, assemble its recording in display order and add measured cues in lib/chinese-number-audio-cues.ts. Clear the resolved pending entries and practices in lib/mini-course-catalog.ts.
