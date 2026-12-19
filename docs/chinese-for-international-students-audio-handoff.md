# Chinese for International Students audio

Reuse the verified Gemini Elementary course recordings listed below. Add the eleven new utterances to the latest main-lesson Gemini batch, using the specified voice.

| File | Voice | Script | Pinyin | Verified recording or action |
| --- | --- | --- | --- | --- |
| `entries/campus-registration-01.mp3` | female | 我是留学生。 | wǒ shì liú xué shēng | course/elementary-1/6c61b287fe1dfced434b4a43a263d23ee758d8a7afc29137ec8247cf55720d4f.mp3 |
| `entries/campus-registration-02.mp3` | female | 护照 | hù zhào | course/elementary-1/4d15402306162ccbaaaaa91763b2fbb8eb51d828eb925bbd88afcf26d1357bfc.mp3 |
| `entries/campus-registration-03.mp3` | female | 请问，我在哪儿报到？ | qǐng wèn wǒ zài nǎr bào dào | Queue Gemini |
| `entries/campus-registration-04.mp3` | female | 我需要带什么材料？ | wǒ xū yào dài shén me cái liào | Queue Gemini |
| `entries/campus-registration-05.mp3` | female | 请把护照放在包里。 | qǐng bǎ hù zhào fàng zài bāo li | course/elementary-1/7472bbeb5754fb5108b9f6ded8a9099dd6e6d1a1c7d57fdeb5aae68bff23357c.mp3 |
| `entries/campus-dorm-01.mp3` | female | 宿舍 | sù shè | course/elementary-1/961aea021595cd722756ec3cd6b7af12bd361cb50a97604ae67876994c350a37.mp3 |
| `entries/campus-dorm-02.mp3` | female | 我在哪儿领钥匙？ | wǒ zài nǎr lǐng yào shi | Queue Gemini |
| `entries/campus-dorm-03.mp3` | female | 宿舍的暖气还没有修好。 | sù shè de nuǎn qì hái méi yǒu xiū hǎo | course/elementary-1/f3d682ad6d4a2c51de86c37afafc0c14ede7136d9c1aa9feb233538036148e8e.mp3 |
| `entries/campus-dorm-04.mp3` | female | 可以请人来看一下吗？ | kě yǐ qǐng rén lái kàn yí xià ma | Queue Gemini |
| `entries/campus-services-01.mp3` | female | 图书馆在什么地方？ | tú shū guǎn zài shén me dì fang | course/elementary-1/79db820ab86cc984407a7dc7b5a0bc888181809441d32c2a13ba00a259485a31.mp3 |
| `entries/campus-services-02.mp3` | female | 从宿舍到教室走路只要五分钟。 | cóng sù shè dào jiào shì zǒu lù zhǐ yào wǔ fēn zhōng | course/elementary-1/0f2a9f7548a5e717c97c4847271b356863c2ac7ca09998d34d132ad4282d9f51.mp3 |
| `entries/campus-services-03.mp3` | female | 学校食堂从上午十一点半到下午一点半开门。 | xué xiào shí táng cóng shàng wǔ shí yī diǎn bàn dào xià wǔ yì diǎn bàn kāi mén | course/elementary-1/c1cd009129b874270ac8475d72b72cc0fb295df9f4b589acfeedb05d683f2175.mp3 |
| `entries/campus-services-04.mp3` | female | 校园卡怎么办？ | xiào yuán kǎ zěn me bàn | Queue Gemini |
| `entries/campus-class-01.mp3` | female | 这门课还能选吗？ | zhè mén kè hái néng xuǎn ma | Queue Gemini |
| `entries/campus-class-02.mp3` | female | 在哪个教室上课？ | zài nǎ ge jiào shì shàng kè | Queue Gemini |
| `entries/campus-class-03.mp3` | female | 我们上午八点半上课，十一点一刻下课。 | wǒ men shàng wǔ bā diǎn bàn shàng kè shí yī diǎn yí kè xià kè | course/elementary-1/047a11c5a19ecdb9616475a2eca00d7fd51eff942efc7a4507b2901f44944a28.mp3 |
| `entries/campus-class-04.mp3` | female | 请问，什么时候开始选课？ | qǐng wèn shén me shí hou kāi shǐ xuǎn kè | Queue Gemini |
| `entries/campus-coursework-01.mp3` | female | 这次作业什么时候交？ | zhè cì zuò yè shén me shí hou jiāo | Queue Gemini |
| `entries/campus-coursework-02.mp3` | female | 我已经写完作业了。 | wǒ yǐ jīng xiě wán zuò yè le | course/elementary-1/6df1d7ea63bd810c4d434a6e43e73b61b633f23218ecb9cbf026485d22896455.mp3 |
| `entries/campus-coursework-03.mp3` | female | 老师，我明天可以请假吗？ | lǎo shī wǒ míng tiān kě yǐ qǐng jià ma | Queue Gemini |
| `entries/campus-coursework-04.mp3` | female | 您能再讲一遍吗？ | nín néng zài jiǎng yí biàn ma | Queue Gemini |

## Chapter and final quiz playback

- `campus-registration-practice.mp3` reuses `entries/campus-registration-05.mp3`.
- `campus-dorm-practice.mp3` reuses `entries/campus-dorm-03.mp3`.
- `campus-services-practice.mp3` reuses `entries/campus-services-02.mp3`.
- `campus-class-practice.mp3` reuses `entries/campus-class-03.mp3`.
- `campus-coursework-practice.mp3` reuses `entries/campus-coursework-02.mp3`.

The final quiz reuses the ready practice recordings for registration, dorm, campus services and class. Once the pending entries are ready, assemble chapter sequences in display order, add measured cue boundaries in `lib/chinese-number-audio-cues.ts`, and clear the resolved entry IDs.

The situations use campus registration and orientation guidance from [Peking University](https://isdplus.pku.edu.cn/ORIENTATION/English/UPON_YOUR_ARRIVAL/Registration1.htm) and [Tsinghua University](https://is.tsinghua.edu.cn/GettingStarted/Registratiorientation.htm). Procedures vary by institution. [MIT Unit 3](https://ocw.mit.edu/courses/res-21g-003-learning-chinese-a-foundation-course-in-mandarin-spring-2011/7413ef603a88dea457928c1f6f8230bc_MITRES_21G_003S11_unit03.pdf#page=33) provides a classroom dialogue reference.

## Verified Gemini batch publication

- `entries/campus-registration-04.mp3` · 我需要带什么材料？ · Gemini batch 191 · `0bd962a448e7f49f3dd54d799ef5793859d392975bf0d4a4221a12c90a8119c4`
- `entries/campus-dorm-04.mp3` · 可以请人来看一下吗？ · Gemini batch 191 · `e566637e03a3a32ddad08d75e2fae4f91e7932b7a629fdd34b09d85e95a3258f`
- `entries/campus-class-02.mp3` · 在哪个教室上课？ · Gemini batch 191 · `1830f2267a283e8bba6a1ea90e15f28e7a33b212786bb174c6bfe5bf18aabf6b`
- `entries/campus-class-04.mp3` · 请问，什么时候开始选课？ · Gemini batch 191 · `7ba7199a23079bcf8e049ef2080ce77448ee3e6fb294fea658e684dda0762d73`
- `entries/campus-coursework-03.mp3` · 老师，我明天可以请假吗？ · Gemini batch 191 · `b8ccb797b3ba9f1e93194c6fdbfea195af4d23c8fcf00d9d2e941b29622b6b5d`
- `entries/campus-coursework-04.mp3` · 您能再讲一遍吗？ · Gemini batch 191 · `e3a1fdcd36acb3107dfcdb10faa1890897c4d141eee243833d453ccdc53a214d`
