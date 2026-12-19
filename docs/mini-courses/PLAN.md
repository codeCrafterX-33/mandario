# Mandario mini-course plan

This is the proposed build order from the mini-course discussion. Review each course with the owner before release. Update this table when a course is built, its audio changes, or its release is verified. Local implementation and production verification are separate.

## Catalog categories

The shared catalog groups mini-courses by learner goal on desktop web, mobile web and in the app. Only built courses can be opened. Other titles appear in a planned list. The development order follows separately.

| Category | Courses |
| --- | --- |
| Foundations | Chinese Numbers, Chinese Tones, Mastering Pinyin, Chinese Radicals |
| Daily Life | Time and Dates, Money and Shopping, Ordering Food, Family and Relationships, Asking for Directions, Colours and Descriptions, Survival Chinese, Chinese for International Students |
| Grammar | Measure Words, Chinese Sentence Structure, The Many Uses of 了 |
| Listening | Chinese Homophones, Chinese Without Translation, Chinese Listening Bootcamp |
| Culture | Everyday Chinese Expressions, Chinese Internet Slang, Think Like a Native Speaker, Chinese Idioms (成语) |

## Course mastery stamps

Keep chapter stamps and their progress count. Collect every chapter stamp to unlock the Final Quiz. A score of at least 12 of 15 (80%) earns the named course mastery stamp. Learners who completed chapters before the quiz was added keep those stamps and can open the quiz immediately.

- Give every course 15 questions, including recording-based listening and course-specific reading and application. Map every question to a chapter for review.
- Provide authored English meanings for every Hanzi answer choice, including distractors. A single English switch at the top defaults on and controls meanings across examples, practice and the final quiz. Keep the pinyin switch independent. Define newly introduced terms explicitly and provide a glossary for explanation-only vocabulary.
- Shuffle question and answer order on each attempt. Allow unlimited retries. Show corrections and chapter links after submission.
- Check unlock eligibility and score on the server. Save each attempt, best score and passing status in the signed-in learner’s database progress.
- Show the course stamp on the completion screen and on the course card in Learn and Mini-courses. Celebrate a first pass and respect reduced motion.
- Verify quiz locking, failed saves, pass and fail, retries, repeat visits and account switches on web and Expo.
- Reuse verified Gemini audio whenever the script fits. Queue missing or rejected listening clips in the latest main-lesson batch. The seventeen existing final quizzes reuse 68 recordings and require no additional clips.
| Final quiz | Reused listening clips |
| --- | --- |
| Chinese Numbers | Chapter practice clips for digits, tens, hundreds and thousands |
| Chinese Tones | Gemini clips for 马, 汤, 米饭 and 朋友, verified against the staged reuse receipt |
| Mastering Pinyin | Chapter practice clips for aspiration, j/q/x, nasal endings and ü |
| Time and Dates | Chapter practice clips for the clock, weekdays, calendar dates and meeting times |
| Measure Words | Chapter practice clips for 本、杯、位 and 多少 |
| Money and Shopping | Chapter practice clips for 钱、便宜、打折 and 现金 |
| Ordering Food | Chapter practice clips for 菜单、咖啡、辣 and 现金 |
| Chinese Sentence Structure | Chapter practice clips for 是、明天、在 and 什么 |
| Family and Relationships | Chapter practice clips for 爸爸、妹妹、奶奶 and 朋友 |
| Asking for Directions | Chapter practice clips for 医院、右边、公里 and 出租车 |
| Chinese Radicals | Chapter practice clips for 你、河、忙 and 读 |
| Colours and Descriptions | Chapter practice clips for 红、短、一样 and 旧 |
| Everyday Chinese Expressions | Chapter practice clips for 你好、不客气、没关系 and 当然 |
| Chinese Internet Slang | Chapter practice clips for 笑、厉害、再见 and 明白 |
| Survival Chinese | Chapter practice clips for 护照、地址、地铁 and 医院 |
| Chinese Homophones | Chapter practice clips for 在、坐、书 and 马 |
| The Many Uses of 了 | Chapter practice clips for 昨天、对不起，我来晚了、没有 and 已经 |


## First eight courses

| Order | Course | Chapters | Learner goal | Build and audio status |
| --- | --- | ---: | --- | --- |
| 1 | Chinese Numbers | 5 | Count, handle missing places and use prices and dates | Built locally. 40 Gemini targets present. Signed-in release checks pending. |
| 2 | Chinese Tones | 6 | Pronounce the four tones and the neutral tone, hear the differences and recognise tone changes in speech | Built locally. [44 audio targets](../chinese-tones-audio-handoff.md) awaiting verified playback. |
| 3 | Mastering Pinyin | 8 | Identify initials and finals, pronounce difficult sound contrasts and read whole words | Ready for local review. [62 of 64 targets](../mastering-pinyin-audio-handoff.md) available. 怕 is queued. Assemble the air chapter track after it arrives. |
| 4 | Time and Dates | 5 | Tell time, name days and months, give birthdays and arrange a meeting | Built locally. [26 of 43 audio targets](../time-and-dates-audio-handoff.md) ready. Thirteen entries requested in the shared batches, including expanded weekday vocabulary. Four sequences await the outstanding entries. |
| 5 | Measure Words | 6 | Choose 个、本、杯、张、件 and other common classifiers for everyday quantities | Built locally with a 15-question final quiz. [Audio handoff](../measure-words-audio-handoff.md) tracks 22 queued example clips. |
| 6 | Money and Shopping | 5 | Ask prices, understand discounts, compare quantities, bargain and pay | Built locally with a 15-question final quiz. [Audio handoff](../money-and-shopping-audio-handoff.md). |
| 7 | Ordering Food | 6 | Read a menu, order food and drinks, explain preferences and pay | Built locally with a 15-question final quiz. [Audio handoff](../ordering-food-audio-handoff.md). |
| 8 | Chinese Sentence Structure | 7 | Use basic grammar and word order to form statements, questions and negatives with time and place | Built locally with a 15-question final quiz. [Audio handoff](../chinese-sentence-structure-audio-handoff.md). |

## Additional recommended mini-courses

This list tracks the remaining recommendations and completed courses beyond the first eight.

| Course | Chapters | Learner goal |
| --- | ---: | --- |
| Family and Relationships | 5 | Built with its final quiz. Name relatives and introduce people in a photo. [Audio handoff](../family-and-relationships-audio-handoff.md). |
| Asking for Directions | 5 | Built with its final quiz. Ask about locations, distances and transport. [Audio handoff](../asking-for-directions-audio-handoff.md). |
| Chinese Radicals | 8 | Built with its final quiz. Recognise eight radicals and separate meaning clues from other components. [Audio handoff](../chinese-radicals-audio-handoff.md). |
| Colours and Descriptions | 5 | Built with its final quiz. Describe and compare objects by colour, size and shape. [Audio handoff](../colours-and-descriptions-audio-handoff.md). |
| Everyday Chinese Expressions | 6 | Built with its final quiz. Practise greetings, thanks, apologies, requests, agreement and reactions. [Audio handoff](../everyday-chinese-expressions-audio-handoff.md). |
| Chinese Internet Slang | 5 | Built with its final quiz. Interpret casual reactions, abbreviations and number slang in context. [Audio handoff](../chinese-internet-slang-audio-handoff.md). |
| Survival Chinese | 8 | Built with its final quiz. Practise travel exchanges and asking for help. [Audio handoff](../survival-chinese-audio-handoff.md). |

## More distinctive Mandario courses

The seven courses below are implemented. Audio handoffs track clips still awaiting generation or verification.

| Course | Learner goal |
| --- | --- |
| Chinese Homophones | Built with five chapters and its final quiz. Distinguish similar sounds and use context for identical ones. [Audio handoff](../chinese-homophones-audio-handoff.md). |
| The Many Uses of 了 | Built with five chapters and its final quiz. Report events, changes, negatives and durations. [Audio handoff](../the-many-uses-of-le-audio-handoff.md). |
| Chinese Without Translation | Built with five chapters and its 15-question final quiz. Match Mandarin to illustrated scenes of people, drinks, colours, positions and actions. [Audio handoff](../chinese-without-translation-audio-handoff.md). |
| Think Like a Native Speaker | Built with five chapters and a 15-question final quiz. Practise requests, reassurance, agreeing, declining and asking for clarification. [Audio handoff](../think-like-a-native-speaker-audio-handoff.md). |
| Chinese Idioms (成语) | Built with four illustrated stories, four Gemini listening clues and a 15-question final quiz. [Audio handoff](../chinese-idioms-audio-handoff.md). |
| Chinese Listening Bootcamp | Built with five chapters, five recorded comprehension checks and a 15-question final quiz. Practise calls, schedules, directions, stories and an interview. [Audio handoff](../chinese-listening-bootcamp-audio-handoff.md). |
| Chinese for International Students | Built with five chapters and a 15-question final quiz. Practise registration, dorm requests, campus services, class schedules and coursework. [Audio handoff](../chinese-for-international-students-audio-handoff.md). |

## Teaching references by course

Before drafting or revising a chapter, open the sources below and record the sections actually consulted in the course notes. These are starting points for research, including for the seventeen built courses. Check vocabulary progression against Mandario’s existing *Developing Chinese – Elementary Comprehensive I* lessons. Write original explanations, examples, scripts, illustrations and questions. Keep textbook files and recordings out of the app. Use Gemini only for learner audio.

Local PDFs live in `reference-assets/mini-courses/` and are ignored by Git. Use the linked sources to restore them on another machine.

- **Oxford** — [Elementary Chinese Grammar](https://www.ctcfl.ox.ac.uk/media/pages/pdf/lang-work_grammar-database_grammar-database-for-hard-copy.pdf), `oxford-grammar.pdf`.
- **MIT** — Julian K. Wheatley, [Learning Chinese: A Foundation Course in Mandarin](https://ocw.mit.edu/courses/res-21g-003-learning-chinese-a-foundation-course-in-mandarin-spring-2011/). All 29 PDFs from Parts I–IV. Section 5.4 means Unit 5 in `mit-unit05.pdf`. Units run from 01 to 12. Character lessons and stroke guides use `mit-char01.pdf` and `mit-stroke01.pdf` through 07. Supplements are `mit-bgd.pdf`, `mit-menu.pdf` and [Pinyin](https://ocw.mit.edu/courses/res-21g-003-learning-chinese-a-foundation-course-in-mandarin-spring-2011/MITRES_21G_003S11_pinyin.pdf) (`mit-pinyin.pdf`).
- **MSU** — Wenying Zhou, [Elementary Chinese I](https://human.libretexts.org/Bookshelves/Languages/Chinese/Elementary_Chinese_I_%28Zhou%29), [LibreTexts PDF](https://downloads.libretexts.org/api/v1/download/human-187630/pdf), `msu-elementary.pdf`. Section numbers follow this 69-page edition.

| Course | Starting references | What to check |
| --- | --- | --- |
| Chinese Numbers | MIT 1.3, 3.2, 3.9, 3.10 | Number order, quantities, prices and numbered sequences. Check missing zeros and 二 versus 两 separately. |
| Chinese Tones | MIT Pinyin, 1.10, 4.1, 5.1 and MSU 1.1 | Compare isolated tones with connected speech. Check neutral tones and tone changes against each recording. |
| Mastering Pinyin | MIT Pinyin, 2.11, 5.15, 7.14 and MSU 1.2–1.3 | Initials, finals, sound contrasts and spelling conventions. |
| Chinese Radicals | MSU 1.4, MIT Characters 4.5 and 6.7, matching stroke guides | Distinguish dictionary radicals from other components. Verify simplified forms. |
| Time and Dates | MIT 4.3, 4.6, 6.4–6.5 and MSU 4.1 (PDF p. 32) | Time phrase order, years and arranging meetings. |
| Money and Shopping | MIT 3.9, 8.5–8.6, 9.3 | Currency and bargaining. Check discount wording against current retail examples. |
| Ordering Food | MIT menu supplement, 5.4, 7.5, 9.9 and MSU 6.1 | Menu vocabulary, ordering and drink preferences. Verify payment phrases with recent usage. |
| Family and Relationships | MSU 3.1–3.2 and MIT 4.8–4.9, 12.4 | Kinship, address and introducing relatives. |
| Asking for Directions | MIT 3.4, 5.9, 6.7, 7.6 | Compass points, routes, destinations and transport. |
| Colours and Descriptions | MIT 6.1–6.2, 8.3, 9.2, 9.5 | Adjective pairs, comparisons, clothes and colours. |
| Survival Chinese | MIT 2.9, 7.6, 10.1, 11.3 | Airport, transport and asking for help. Verify local emergency information with current official sources. |
| Chinese for International Students | MIT 3.11, 5.3, 12.6 and MSU 8.1–8.2 | Classroom speech. Use current university guides for registration and dormitory procedures. |
| Measure Words | Oxford, MIT 3.2, 3.7, 9.2 | Verify each classifier with its noun and context in a current Mandarin dictionary. |
| Chinese Sentence Structure | Oxford, MIT 1.4–1.7, 4.2–4.3 and Unit 7 question-word appendix | Predicate types, negation, questions and time/place order. |
| The Many Uses of 了 | Oxford and MIT 7.9, 8.10 | Contrast verb suffix and sentence-final uses in context. |
| Chinese Homophones | MIT Pinyin, 4.1, 10.6 | Verify dictionary readings including tones. Use context for true homophones and sound contrasts for near matches. |
| Chinese Without Translation | MSU 3.1, 6.1 and MIT 9.2, 9.5 | Design original picture prompts for people, drinks, clothing and colours with one clear answer. |
| Chinese Listening Bootcamp | MSU 7.1–7.2 and MIT 7.4–7.5, 8.8, 10.4 | Progress from short calls to dialogues, narratives and interviews using original Gemini scripts. |
| Everyday Chinese Expressions | MIT 1.8–1.9, 3.5–3.6 and MSU 4.2 | Greetings, apologies, responses and offers. Check degrees of formality. |
| Chinese Internet Slang | Recent dated public usage on two independent Chinese platforms per expression | Record links, dates, audience, meaning and offensiveness. Recheck before release. Older PDFs cannot establish current usage. |
| Think Like a Native Speaker | MSU 5.2, 7.2 and MIT 11.3 | Check alternative phrasings with contemporary speakers for relationship, region and register. |
| Chinese Idioms (成语) | [Ministry of Education idiom dictionary](https://dict.idioms.moe.edu.tw/) and MIT background supplement for context | Check origin, meaning, simplified spelling and modern usage for each idiom. Write original stories. |

## Curriculum depth review

The 22 mini-courses teach the specific outcomes in the roadmap. Their knowledge checks and final quizzes measure recognition and comprehension. When reviewing coverage against the source chapters, also check whether learners can produce an answer without choices and transfer the pattern to a new situation.

- Chinese Idioms starts with four illustrated expressions. The daily Learn card reinforces their literal images and practical meanings. A broader reference would need more idioms across situations, independently checked meanings, and original usage examples. [Hanzi Guide](https://www.hanzi.guide/idioms/) is a presentation reference.
- Listening Bootcamp has recorded comprehension checks across five situations. Its longest practice needs a connected exchange to assess turn-by-turn understanding.
- For speaking-focused courses, a short unaided task provides a separate check from the multiple-choice final. Examples include ordering a meal from a new menu and asking for directions from an unfamiliar location.

## Checklist for each course

1. Define a practical outcome for every chapter. Write short explanations, matched Hanzi, pinyin and meanings, one reading question and one listening question with feedback. Keep the source in content/course/mini-courses.
2. Register the course in lib/mini-course-catalog.ts. Reuse the notebook card, chapter tabs on web, Expo chapter picker, pinyin switch, Logan Laoshi and account-specific mastery stamps. Check Learn and Mini-courses discovery and the native Learn link.
3. Inventory individual examples, chapter sequences and quizzes. Use Gemini only. Verify exact text, pronunciation and provenance of reused takes, including newer published sources. Send missing or rejected takes to the audio chat for the latest open batch. Deduplicate against pending requests. Never start a separate run or substitute device speech.
4. Build sequences from verified recordings in display order. Save measured start times. Check individual playback, speed, highlighting, interruption and written prompts. Mark pending items clearly without disabling other available recordings.
5. Run web and app checks. Inspect small and wide screens, large type, pinyin on and off, keyboard navigation, quiz feedback, stamp saving, sign-in protection and cross-device progress. Record checks that still need a real device or account.
6. Share the course and open issues for review. Follow the project publishing workflow after approval. Record the release commit and verified production playback separately.
