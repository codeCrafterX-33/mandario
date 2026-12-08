# Listening Lab audio index

Source WAVs are in `tmp/listening`; mastered MP3s and line clips are in `public/audio/<track>`. Logical audio identities and URLs are indexed by each episode JSON and the track audio manifest.

| Level | Episode | Prerequisite | Duration | Turns |
| --- | --- | --- | --- | --- |
| HSK-1 | A call before lunch (`hsk1-afternoon-call`) | hsk1-daily-routine | 26.5s | 8 |
| HSK-1 | One more drink (`hsk1-cafe-order`) | hsk1-cafe-and-numbers | 19.1s | 6 |
| HSK-1 | At the café (`hsk1-cafe`) | hsk1-cafe-and-numbers | 8.3s | 4 |
| HSK-1 | A friend at home (`hsk1-family-visit`) | hsk1-family-and-age | 26.0s | 8 |
| HSK-1 | At the fruit shop (`hsk1-fruit-order`) | hsk1-shopping-and-fruit | 30.2s | 9 |
| HSK-1 | Plans for the afternoon (`hsk1-rainy-day`) | hsk1-weather-and-seasons | 32.8s | 8 |
| HSK-1 | Where shall we go? (`hsk1-school-visit`) | hsk1-around-the-neighborhood | 35.1s | 9 |
| HSK-1 | A friend is arriving (`hsk1-station-call`) | hsk1-completed-days | 32.4s | 9 |
| HSK-1 | Learning together (`hsk1-study-together`) | hsk1-skills-and-languages | 33.6s | 9 |
| HSK-1 | When shall we meet? (`hsk1-tea-time`) | hsk1-dates-and-time | 22.6s | 6 |
| HSK-2 | A morning call (`hsk2-01-morning-call`) | hsk2-routines-and-rest | 36.3s | 8 |
| HSK-2 | After school (`hsk2-02-after-school`) | hsk2-hobbies-together | 42.4s | 8 |
| HSK-2 | Before class (`hsk2-03-before-class`) | hsk2-ready-for-class | 43.3s | 8 |
| HSK-2 | A visit to Lin’s home (`hsk2-03-introductions`) | hsk2-people-in-our-lives | 50.4s | 8 |
| HSK-2 | At the station (`hsk2-04-at-the-station`) | hsk2-across-town | 45.3s | 8 |
| HSK-2 | A weekend trip (`hsk2-05-a-weekend-trip`) | hsk2-a-weekend-away | 45.6s | 8 |
| HSK-2 | At the clothes shop (`hsk2-06-at-the-shop`) | hsk2-choosing-at-the-market | 42.4s | 8 |
| HSK-2 | Ordering lunch (`hsk2-07-ordering-lunch`) | hsk2-a-table-for-friends | 54.1s | 10 |
| HSK-2 | An afternoon plan (`hsk2-08-an-afternoon-plan`) | hsk2-changing-skies | 44.4s | 8 |
| HSK-2 | A small surprise (`hsk2-09-a-small-surprise`) | hsk2-gifts-and-messages | 54.2s | 10 |
| HSK-2 | A call from school (`hsk2-09-feeling-better`) | hsk2-feeling-better | 54.0s | 8 |
| HSK-2 | After the lesson (`hsk2-10-after-the-lesson`) | hsk2-tell-your-story | 61.3s | 10 |

## Standalone everyday HSK 1 batch

These scenes use an internal cumulative vocabulary ceiling and do not require a linked course lesson. Full sources and request sidecars are preserved under `tmp/listening/takes/<episode>/everyday-v1.wav`. The adjacent audit, alignment and cuts JSON files retain the transcription and boundary evidence. All 36 independent line clips were cut from these full takes.

| Episode ID | Title | Turns | Measured full duration | Vocabulary ceiling |
| --- | --- | ---: | ---: | --- |
| hsk1-everyday-new-friend | Meeting someone new | 10 | 30.75s | Early HSK 1 (through lesson 4) |
| hsk1-everyday-shared-meal | Before a meal | 12 | 49.66s | Middle HSK 1 (through lesson 8) |
| hsk1-everyday-before-home | Before going home | 14 | 51.82s | Full HSK 1 (through lesson 12) |

These are episodes 11–13 within HSK 1; existing episode positions remain unchanged. Every scene has four questions and custom role-play intent cues. Request accounting used three free-tier generation requests for this batch, with no billing changes. A short natural interjection before the apple suggestion in the meal scene is harmless and is not tested as curriculum content.

## HSK 3 recordings

| Episode ID | Title | Turns | Measured full duration | Lesson |
| --- | --- | ---: | ---: | --- |
| hsk3-01-weekend-plan | Ready for the mountain | 16 | 100.63s | HSK 3 lesson 1: A plan worth making |
| hsk3-02-library-meeting | A change of meeting place | 16 | 96.8s | HSK 3 lesson 2: Meet me by the library |
| hsk3-03-guest-visit | Getting ready for guests | 16 | 99.72s | HSK 3 lesson 3: A table that welcomes |
| hsk3-03-quiet-practice | Practising with a friend | 16 | 102.97s | HSK 3 lesson 4: Make time for what you love |
| hsk3-04-feeling-better | Changing the plan | 16 | 101.09s | HSK 3 lesson 5: Feel better day by day |
| hsk3-05-missing-key | Just before leaving | 16 | 98.49s | HSK 3 lesson 6: Find a way through |
| hsk3-06-shirt-choice | A shirt that fits | 16 | 110.89s | HSK 3 lesson 7: Choose something that fits |
| hsk3-07-new-neighbor | A neighbor’s welcome | 16 | 112.50s | HSK 3 lesson 8: People who make a place |
| hsk3-08-airport-bag | Before takeoff | 16 | 105.08s | HSK 3 lesson 9: A journey in your own words |
| hsk3-10-festival-program | An afternoon at the festival | 16 | 118.13s | HSK 3 lesson 10: Keep a day worth remembering |
| hsk3-09-class-performance | One last rehearsal | 16 | 115.98s | HSK 3 lesson 11: Make learning part of life |
| hsk3-10-new-home-gathering | The first evening at home | 16 | 114.28s | HSK 3 lesson 12: Tell the whole story |

Selected source: `tmp/listening/takes/hsk3-01-weekend-plan/hsk3-pilot-v3.wav`. The full recording and 16 line replays are hosted in the dedicated listening account and verified in Postgres. Earlier takes and audit evidence are preserved locally. See `docs/listening-hsk3-pilot.md` for content review and release limits.

Episode 2 source: `tmp/listening/takes/hsk3-02-library-meeting/hsk3-library-v1.wav`. Its full recording and 16 line clips are hosted and verified in Postgres. See `docs/listening-hsk3-library.md`.

Episode 3 source: `tmp/listening/takes/hsk3-03-guest-visit/hsk3-guests-v2.wav`. Full/line assets and linked lesson are hosted and verified. See `docs/listening-hsk3-guests.md`.

Episode 4 source: `tmp/listening/takes/hsk3-03-quiet-practice/hsk3-practice-v2.wav`. Full/line assets and the linked lesson are published and verified. The earlier take remains preserved. See `docs/listening-hsk3-practice.md`.

## HSK 4

| Episode | Title | Turns | Duration | Linked lesson |
| --- | --- | ---: | ---: | --- |
| hsk4-01-keeping-in-touch | Keeping in touch | 16 | 128.42s | HSK 4 lesson 1: What lasts between people |
| hsk4-02-clearing-the-air | Clearing the air | 16 | 119.45s | HSK 4 lesson 2: Friends you can count on |
| hsk4-03-before-the-interview | Before the interview | 16 | 94.06s | HSK 4 lesson 3: Making a clear impression |
| hsk4-04-a-better-way-to-work | A better way to work | 16 | 107.51s | HSK 4 lesson 4: Work that feels worthwhile |
| hsk4-05-buying-what-fits | What fits the bag? | 16 | 113.00s | HSK 4 lesson 5: Buying what actually fits |
| hsk4-06-a-tea-set-for-every-day | A tea set for every day | 16 | 115.26s | HSK 4 lesson 6: Looking closer at value |
| hsk4-07-an-evening-walk | After a long day | 16 | 109.03s | HSK 4 lesson 7: Habits that keep you well |
| hsk4-08-by-the-river | A different route | 16 | 118.81s | HSK 4 lesson 8: Seeing beauty in daily life |
| hsk4-09-the-next-match | The next match | 16 | 105.98s | HSK 4 lesson 9: Moving past setbacks |
| hsk4-10-a-good-morning | A good morning | 16 | 117.67s | HSK 4 lesson 10: Measuring a good day |
| hsk4-11-the-bookshop-circle | The bookshop circle | 8 | 56.70s | HSK 4 lesson 11: Books that stay with you |
| hsk4-12-looking-again | Looking again | 8 | 61.36s | HSK 4 lesson 12: Looking with an open mind |
| hsk4-13-before-the-curtain | Before the curtain | 8 | 56.02s | HSK 4 lesson 13: Stories in tea and stage |
| hsk4-14-fewer-bags | Fewer bags | 8 | 44.66s | HSK 4 lesson 14: Protecting where we live |
| hsk4-15-one-small-step | One small step | 8 | 54.08s | HSK 4 lesson 15: Encouraging someone to grow |
| hsk4-16-neighbors-show-up | Neighbors show up | 8 | 48.73s | HSK 4 lesson 16: Small choices, better days |
| hsk4-17-the-cooler-path | The cooler path | 8 | 58.05s | HSK 4 lesson 17: In step with the seasons |
| hsk4-18-study-with-fewer-alerts | Study with fewer alerts | 8 | 60.75s | HSK 4 lesson 18: How technology shapes our day |
| hsk4-19-a-taste-of-home | A taste of home | 8 | 57.25s | HSK 4 lesson 19: The taste of ordinary life |
| hsk4-20-at-the-gate | At the gate | 8 | 59.48s | HSK 4 lesson 20: Looking back at the journey |
