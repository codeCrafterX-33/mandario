# Mastering Pinyin audio

Use only Gemini recordings. The 64 playback targets cover 48 examples, eight chapter sequences and eight listening questions. Sources below except 绿 match exact female entries in content/course/*/audio-manifest.json with Gemini-labelled URLs. The reused MP3s were decoded locally. Review pronunciation before release.

Regular batch `conversations-161/gemini-v1` returned a candidate for 怕 (pà). The transcript matched and the measured pitch fell. The candidate, assembled air sequence and measured cue times are staged in `tmp/listening/mastering-pinyin-review/` pending listening review. Reuse the existing rounded sequence and its verified Gemini 绿. Request another 怕 only if the take is rejected, using spare capacity from a regular batch. Keep the quiz prompts unchanged.

Save verified files in public/mini-courses/mastering-pinyin/ at the listed paths. Assemble the air chapter sequence from its six entries in order, decoded as mono 24 kHz PCM with 400 ms silence after each. Encode each sequence as 128 kbps MP3. Add actual cumulative start times in seconds to lib/chinese-number-audio-cues.ts alongside the other chapters. Clear the corresponding pending entries in lib/mini-course-catalog.ts only after files and cues are verified. Test both playback speeds, highlighting and quizzes on web and Expo. Publish through the usual audio workflow.

| File | Mandarin | Reading | Source or action |
|---|---|---|---|
| `entries/syllables-01.mp3` | 妈 | mā | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797479514/mandario/course-audio/hello-tone-gemini-2b29d3c49b762bd24e4055b9.mp3) |
| `entries/syllables-02.mp3` | 马 | mǎ | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797479514/mandario/course-audio/hello-tone-gemini-a8c651e398bbb19c4bec9f90.mp3) |
| `entries/syllables-03.mp3` | 大 | dà | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353280/mandario/course-audio/word-gemini-9bd9561f4ef0a2a07bcf2faf.mp3) |
| `entries/syllables-04.mp3` | 你 | nǐ | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353276/mandario/course-audio/word-gemini-ebc3c91d15bc6c50065e74b7.mp3) |
| `entries/syllables-05.mp3` | 好 | hǎo | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353276/mandario/course-audio/word-gemini-175f55e612805ab2a6c93e13.mp3) |
| `entries/syllables-06.mp3` | 茶 | chá | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353278/mandario/course-audio/word-gemini-e7cbc8f4ad00543c208de326.mp3) |
| `syllables-examples.mp3` | 妈。马。大。你。好。茶 | In order | Assembled |
| `syllables-practice.mp3` | 马 | Same reading | Reused `entries/syllables-02.mp3` |
| `entries/air-01.mp3` | 八 | bā | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353172/mandario/course-audio/hsk-1/word-gemini-2991d0e2176dbfe9892142ea.mp3) |
| `entries/air-02.mp3` | 怕 | pà | Queued for Gemini |
| `entries/air-03.mp3` | 刀 | dāo | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353228/mandario/course-audio/hsk-4/word-gemini-9976119779849e7f8e2f1f1b.mp3) |
| `entries/air-04.mp3` | 他 | tā | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353277/mandario/course-audio/word-gemini-e47ca52c904db2d6b87bcefe.mp3) |
| `entries/air-05.mp3` | 狗 | gǒu | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353173/mandario/course-audio/hsk-1/word-gemini-c06e80402f8f3ca055a8b120.mp3) |
| `entries/air-06.mp3` | 口 | kǒu | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353280/mandario/course-audio/word-gemini-7217de4a193a3e0ea7ace719.mp3) |
| `air-examples.mp3` | 八。怕。刀。他。狗。口 | In order | Assemble after missing entry arrives |
| `air-practice.mp3` | 口 | Same reading | Reused `entries/air-06.mp3` |
| `entries/front-01.mp3` | 家 | jiā | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353280/mandario/course-audio/word-gemini-a60b69e7000e12f61ffdfffe.mp3) |
| `entries/front-02.mp3` | 七 | qī | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353172/mandario/course-audio/hsk-1/word-gemini-981fd9f4843977af546c8bd6.mp3) |
| `entries/front-03.mp3` | 西 | xī | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353207/mandario/course-audio/hsk-3/word-gemini-95409d8181269fb59cbe8ac8.mp3) |
| `entries/front-04.mp3` | 叫 | jiào | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353276/mandario/course-audio/word-gemini-d9760f45c5be73894952b7db.mp3) |
| `entries/front-05.mp3` | 钱 | qián | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353170/mandario/course-audio/hsk-1/word-gemini-c75ad64a66ea48eb4a255d87.mp3) |
| `entries/front-06.mp3` | 小 | xiǎo | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353173/mandario/course-audio/hsk-1/word-gemini-ac8d32c8f73093d8dce68ca2.mp3) |
| `front-examples.mp3` | 家。七。西。叫。钱。小 | In order | Assembled |
| `front-practice.mp3` | 钱 | Same reading | Reused `entries/front-05.mp3` |
| `entries/tongue-01.mp3` | 早 | zǎo | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353284/mandario/course-audio/word-gemini-4f9114184558ff591655290e.mp3) |
| `entries/tongue-02.mp3` | 找 | zhǎo | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353290/mandario/course-audio/word-gemini-4db791789904c291354936fe.mp3) |
| `entries/tongue-03.mp3` | 次 | cì | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353190/mandario/course-audio/hsk-2/word-gemini-ee3da521e2b5e889325e6a0d.mp3) |
| `entries/tongue-04.mp3` | 吃 | chī | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353278/mandario/course-audio/word-gemini-ff6ba7b49608c7dcdc4217a1.mp3) |
| `entries/tongue-05.mp3` | 四 | sì | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353169/mandario/course-audio/hsk-1/word-gemini-394241481ec46896fee2a5dc.mp3) |
| `entries/tongue-06.mp3` | 是 | shì | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353277/mandario/course-audio/word-gemini-b844acf576d6a966537d8995.mp3) |
| `tongue-examples.mp3` | 早。找。次。吃。四。是 | In order | Assembled |
| `tongue-practice.mp3` | 是 | Same reading | Reused `entries/tongue-06.mp3` |
| `entries/glides-01.mp3` | 买 | mǎi | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353281/mandario/course-audio/word-gemini-8834bda4dde552af0152b5fc.mp3) |
| `entries/glides-02.mp3` | 杯 | bēi | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353278/mandario/course-audio/word-gemini-6aa9fa70484cb41a2e210c2a.mp3) |
| `entries/glides-03.mp3` | 猫 | māo | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353173/mandario/course-audio/hsk-1/word-gemini-7ac7debf3c0fcd9123576b50.mp3) |
| `entries/glides-04.mp3` | 楼 | lóu | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353199/mandario/course-audio/hsk-3/word-gemini-03688fffc2e387c04097f004.mp3) |
| `entries/glides-05.mp3` | 九 | jiǔ | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353172/mandario/course-audio/hsk-1/word-gemini-8e9ba2fbefb53f6600338a9d.mp3) |
| `entries/glides-06.mp3` | 水 | shuǐ | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353278/mandario/course-audio/word-gemini-67e3b95e15290e64b29fb64a.mp3) |
| `glides-examples.mp3` | 买。杯。猫。楼。九。水 | In order | Assembled |
| `glides-practice.mp3` | 楼 | Same reading | Reused `entries/glides-04.mp3` |
| `entries/nasals-01.mp3` | 三 | sān | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353169/mandario/course-audio/hsk-1/word-gemini-d26e723110ccf8f09f17bae1.mp3) |
| `entries/nasals-02.mp3` | 上 | shàng | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353281/mandario/course-audio/word-gemini-dc56c687ae2846aab337b139.mp3) |
| `entries/nasals-03.mp3` | 真 | zhēn | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353193/mandario/course-audio/hsk-2/word-gemini-1532bc48cc32d25656979a83.mp3) |
| `entries/nasals-04.mp3` | 灯 | dēng | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353212/mandario/course-audio/hsk-3/word-gemini-5bb495e722d8261b2324eff8.mp3) |
| `entries/nasals-05.mp3` | 进 | jìn | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353288/mandario/course-audio/word-gemini-e8ac39f33e3e1dc6ba07891a.mp3) |
| `entries/nasals-06.mp3` | 轻 | qīng | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353297/mandario/course-audio/word-gemini-536d26d923565c7b41e0336e.mp3) |
| `nasals-examples.mp3` | 三。上。真。灯。进。轻 | In order | Assembled |
| `nasals-practice.mp3` | 进 | Same reading | Reused `entries/nasals-05.mp3` |
| `entries/rounded-01.mp3` | 女 | nǚ | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353287/mandario/course-audio/word-gemini-fc4c2759404e07b0b0a656ce.mp3) |
| `entries/rounded-02.mp3` | 路 | lù | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353180/mandario/course-audio/hsk-1/word-gemini-89d2be3f01ef871c16f0f878.mp3) |
| `entries/rounded-03.mp3` | 绿 | lǜ | Reused Gemini Fola, conversations-009-recovered-candidates/052.mp3 |
| `entries/rounded-04.mp3` | 雨 | yǔ | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353178/mandario/course-audio/hsk-1/word-gemini-c13b603e5ab31075878acd0e.mp3) |
| `entries/rounded-05.mp3` | 去 | qù | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353280/mandario/course-audio/word-gemini-b38370e8b3563c81753b0ab6.mp3) |
| `entries/rounded-06.mp3` | 月 | yuè | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353279/mandario/course-audio/word-gemini-9d0c63232f1e8381fea3e6f2.mp3) |
| `rounded-examples.mp3` | 女。路。绿。雨。去。月 | In order | Assembled |
| `rounded-practice.mp3` | 去 | Same reading | Reused `entries/rounded-05.mp3` |
| `entries/words-01.mp3` | 中国 | zhōng guó | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353278/mandario/course-audio/word-gemini-86a6b39001c2959f7340bea3.mp3) |
| `entries/words-02.mp3` | 北京 | běi jīng | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353178/mandario/course-audio/hsk-1/word-gemini-47762fa7c3257e1d9a9091f7.mp3) |
| `entries/words-03.mp3` | 手机 | shǒu jī | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353289/mandario/course-audio/word-gemini-111b161e1378e888768d43f6.mp3) |
| `entries/words-04.mp3` | 学校 | xué xiào | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353174/mandario/course-audio/hsk-1/word-gemini-8a8b1c20949ae13c915922c5.mp3) |
| `entries/words-05.mp3` | 明天 | míng tiān | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353279/mandario/course-audio/word-gemini-d12c191a0c9f1f80302278e7.mp3) |
| `entries/words-06.mp3` | 再见 | zài jiàn | [Reused Gemini](https://res.cloudinary.com/dt4lwkxz4/video/upload/v1797353277/mandario/course-audio/word-gemini-6bb1f9b033fa81b0d16086d6.mp3) |
| `words-examples.mp3` | 中国。北京。手机。学校。明天。再见 | In order | Assembled |
| `words-practice.mp3` | 明天 | Same reading | Reused `entries/words-05.mp3` |
