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
