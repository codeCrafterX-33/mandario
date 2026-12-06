# Mandario Listening Lab & HSK Curriculum Review

Audit of the current Listening Lab implementation, HSK 1–3 curriculum, audio durations, comprehension questions, progress storage, and Gemini TTS generation/splitting pipeline, with concrete recommendations and a pilot plan.

Throughout this document, **verified findings** come directly from inspecting the codebase and measured audio; **proposals** are clearly labeled.

---

## 1. What to Keep, Improve, or Replace

### Keep (solid engineering & pedagogical foundations)
- **Audio-first, layered transcript reveal** in `app/learn/hsk/listening/practice.tsx` (`Audio only` → `Chinese` → `Chinese and pinyin` → `With English`). Forcing learners to listen before seeing text is the right default.
- **Line-level clue replay on wrong answers** (`app/learn/hsk/listening/practice.tsx`) backed by independently cut line MP3s (`scripts/split-listening-audio.mjs`) with `asetpts=PTS-STARTPTS` before fades.
- **Immutable first-attempt scoring with optimistic concurrency and content versioning** in `lib/listening-progress.ts` and `app/api/learn/listening/route.ts` (advisory lock + `contentVersion` hash). That already protects measurement integrity.
- **Two-speaker Gemini TTS + local Whisper alignment workflow** (`scripts/generate-listening-pilot.mjs`, `docs/listening-lab-handoff.md`). Generating full dialogues in one call preserves natural prosody and conserves free-tier quota.

### Improve (good core, weak execution)
1. **No speed control, A–B loop, or click-to-save words in Listening Lab**, even though the rest of the codebase already built them:
   - `components/exam/AudioPromptPlayer.tsx` already supports `0.8x / 1x` playback rate.
   - `components/learn/steps/Conversation.tsx` already has `rolePlay` (hiding one speaker's turns), `toneColors`, `RubyText`, and click-to-save words to `SavedCourseWord`.
   - Yet `app/learn/hsk/listening/practice.tsx` uses two bare `<audio controls>` elements with no speed toggle, no replay-line shortcut, no role-play hiding, and no word lookup/save.
2. **Episode lengths and pacing are too thin — and HSK 3 drafts actually regress in length:**
   - Verified `ffprobe` durations: HSK 1 ranges from **8.3s** (`content/listening/hsk1-cafe.json`, 4 turns, 20 hanzi) to **35.1s** (`content/listening/hsk1-school-visit.json`, 9 turns, 100 hanzi). Three HSK 1 episodes are under 23 seconds (`8.3s`, `19.1s`, `22.6s`).
   - HSK 2 ranges from **36.3s** (137 hanzi) to **61.3s** (235 hanzi) at **3.38–4.03 hanzi/s**.
   - **Verified regression in HSK 3 drafts** (`content/listening/drafts/hsk3-*.json`): all 10 drafts have only **8 turns** and **103–180 hanzi** (average ~131 hanzi) — *shorter* than the published HSK 2 episodes (average ~178 hanzi). At Gemini's measured HSK 2 rate (~3.7 hanzi/s), `hsk3-01-weekend-plan.json` (103 hanzi) will only yield ~28s of audio, nowhere near its `targetSeconds: 40`, and `hsk3-10-new-home-gathering.json` (180 hanzi) will yield ~48s, nowhere near `targetSeconds: 75`.
3. **Question design has leaks and low cognitive demand:**
   - **Title-answer leaks**: In `content/listening/hsk2-06-at-the-shop.json`, the title is `"At the clothes shop"` and Q1 asks `"What are they doing?"` with options `["Packing for a flight", "Choosing clothes to buy", "Looking for a restaurant"]` — solvable without pressing Play.
   - **All questions are English 3-option MCQs** (2–3 per episode). Even in late HSK 2 and HSK 3 drafts, learners never have to read Chinese options, verify a Mandarin statement, or handle an open/transfer task.
   - **No pre-listening task**: `app/learn/hsk/listening/page.tsx` only says *"Listen to the conversation, then answer N questions about what you hear"* plus optional `preListen` glosses. Learners have no gist purpose before pressing Play.
4. **Episode-to-lesson mapping is incomplete and sometimes mislabeled** (detailed in Section 4):
   - HSK 1 has **3 lessons with zero episodes** (L1, L2, L11) and 2 episodes crammed onto L3 (`hsk1-cafe` at 8.3s is redundant with `hsk1-cafe-order`).
   - HSK 1 L12 (`hsk1-completed-days`) is linked to `content/listening/hsk1-station-call.json`, which covers **4/16 (25%)** of L12's vocabulary and **zero** past negation (`没/没有`), while actually testing L11's transport vocabulary (`火车站`, `出租车`, `坐`, `下车`).
   - HSK 3 drafts skip L3 and L10 entirely.

### Replace (fundamentally insufficient for listening + speaking)
1. **Replace the single static text line `"Echo practice · Replay a line from the conversation and say it aloud."`** (`app/learn/hsk/listening/practice.tsx`). That is not speaking practice — it has no pacing, no chunking, no role-taking, no recording/self-check, and no transfer prompt.
2. **Replace `content/listening/hsk1-cafe.json` (8.3s, 4 turns, 20 hanzi)** — it is a micro-exchange, not a listening episode. Fold its core into a stronger L3 episode or demote it to an inline warm-up.
3. **Replace single-number completion tracking** (`completedEpisodes` + `last first-listen score` in `components/profile/LearningProgressSummary.tsx`). Right now, clicking `"Ready for the questions"` without even finishing the audio (`app/learn/hsk/listening/practice.tsx`) lets a user guess through 3 MCQs and mark the episode "completed."

---

## 2. Target Conversation Length vs. Total Practice Time

**Key distinction:** Recording length should grow modestly with proficiency, while **total active practice time** comes from multi-pass listening + structured speaking stages (not from stretching a recording with dead air or filler).

At Gemini TTS's measured conversational Mandarin rates in the repo (**~2.7–3.3 hanzi/s** for HSK 1, **~3.5–4.0 hanzi/s** for HSK 2, and target **~3.8–4.4 hanzi/s** for HSK 3), here are recommended targets:

| Band | Turns | Target Hanzi | Recording Length | Total Practice Time | How Challenge Increases (No Filler) |
| --- | --- | --- | --- | --- | --- |
| **HSK 1 Early (L1–L4)** | 8–10 | 85–120 | **30–45s** | **6–8 min** | Clear turn-taking, one small negotiation (wrong time/price/option adjusted once), concrete numbers/dates/items. |
| **HSK 1 Mid (L5–L8)** | 10–12 | 120–160 | **45–55s** | **8–10 min** | Two connected topics (e.g., location + price, or family + plan), simple cause/preference, mild distraction option mentioned and rejected. |
| **HSK 1 Late (L9–L12)** | 12–14 | 155–200 | **55–70s** | **9–12 min** | Time-frame shifts (yesterday/now/tomorrow), `没` vs `了` contrast, multi-step logistics (transport + time + errand). |
| **HSK 2 Early (L1–L4)** | 12–14 | 190–240 | **55–70s** | **10–12 min** | Longer turns (15–22 hanzi), explicit reasons (`因为…所以…`, `得`), polite hedging (`一下`, `吧`), natural back-channeling (`是啊`, `那就好`). |
| **HSK 2 Mid (L5–L8)** | 14–16 | 240–300 | **70–85s** | **12–14 min** | Multi-criteria comparison (`比`, `最`, `有点儿` vs `一点儿`), spatial directions with a correction, changing an order mid-conversation. |
| **HSK 2 Late (L9–L12)** | 14–16 | 280–350 | **80–95s** | **12–15 min** | Contrastive discourse (`虽然…但是…`), continuing states (`着`), predictions vs possibilities (`会` vs `可能`), retelling a brief past incident. |
| **HSK 3 Early (L1–L4)** | 14–16 | 320–400 | **85–105s** | **14–16 min** | Multi-constraint planning (schedule + gear + backup), result/directional complements (`准备好`, `上来/下去`), subtle preference negotiation. |
| **HSK 3 Mid (L5–L8)** | 16–18 | 380–470 | **100–120s** | **15–18 min** | Problem-solving arc (problem → failed check → recalled clue → resolution), `把` / potential complements, implicit attitude or polite refusal. |
| **HSK 3 Late (L9–L12)** | 16–20 | 450–550 | **115–140s** | **16–20 min** | Connected mini-narratives inside dialogue (30–45 hanzi turns), `不但…而且…`, `只要…就…`, `被`, distinguishing speaker's view from a third party's. |

**Design tradeoff:** Longer than ~70s at HSK 1 or ~140s at HSK 3 hurts working-memory retention and makes re-listening tedious; shorter than 30s at HSK 1 or 85s at HSK 3 fails to build sustained real-time parsing (learners hold the whole clip in echoic memory rather than processing discourse).

---

## 3. Learner Flow: Connecting Listening to Speaking

A single 5-stage loop turns passive comprehension into active production. Each stage has a clear job:

1. **Stage 1 — Blind Gist + Independent Listening (No transcript)**
   - Show a 1-sentence **listening purpose** (never spoiling the answers) + optional 1–2 `preListen` items *only* if genuinely above-level.
   - Play full recording at `1.0x`. Answer **3–4 comprehension questions** (gist, key detail, inference/change-of-plan). First-try answers are locked and recorded as **independent comprehension**.
2. **Stage 2 — Guided Repair & Chunk Notice (Selective transcript)**
   - On any missed question, replay the **clue line** (with optional `0.8x` speed).
   - Unlock the progressive transcript (`Audio only` → `Hanzi` → `Hanzi + Pinyin` → `English`) with **3–4 highlighted high-utility chunks** (e.g. `虽然…但是…`, `两点十分见面`, `穿好衣服`) that learners can tap to replay or save to `SavedCourseWord`.
3. **Stage 3 — Chunk Drill & Shadowing (Form + prosody)**
   - Play 3–4 target turns/chunks with a built-in **speak-back window** (auto-pause = `1.3 × clip duration`, or tap-to-record + instant side-by-side playback against the native clip).
   - Learners compare their rhythm/tones directly against the model.
4. **Stage 4 — Role-Play (Guided interactive production)**
   - Learner chooses **Lin** or **Chen**. The partner's lines play automatically; the learner's turn pauses with configurable scaffolding:
     - **HSK 1**: Hanzi + Pinyin + English prompt (or English + key chunk).
     - **HSK 2**: English intent + 1–2 target grammar cues (Hanzi hidden behind a "peek" button).
     - **HSK 3**: Situation cue only (e.g., *"Politely disagree and suggest a warmer color because it's windy"*), no verbatim script required.
5. **Stage 5 — Transfer Micro-Task (Original response in a new situation)**
   - A short **new prompt** (1–2 audio lines from Lin/Chen in a *different* scenario using the same lesson grammar/vocab) where the learner must understand the twist and **produce an original 1–3 sentence spoken reply** (recorded locally + self-checked against a 3-point checklist + 1–2 model responses they can play afterward).

### Level-appropriate emphasis
- **HSK 1:** Heavy on Stages 1–3 (comprehension, chunk shadowing, scaffolded role-play); Stage 5 is a 1-sentence substitution/response (e.g., *"Lin asks to meet Saturday at 2:00 — say you can't Saturday and propose Sunday at 3:10"*).
- **HSK 2:** Balanced across all 5 stages; Stage 4 hides the script by default; Stage 5 asks for a 2-sentence reply combining a choice + reason/contrast.
- **HSK 3:** Faster Stage 1 (include 1 Chinese-option or True/False/Not-Mentioned item), deeper Stage 4 (paraphrase allowed), and Stage 5 is a 3–4 sentence voice-message response handling a constraint change.

**Tradeoff:** Making all 5 stages mandatory before "completing" an episode will frustrate learners who are on a train and can't speak aloud. **Recommendation:** Make **Listening Check (Stages 1–2)** and **Speaking Studio (Stages 3–5)** two visibly distinct halves on the same episode page, tracked separately so commuters can finish listening now and return for speaking later.

---

## 4. Curriculum Coverage Audit & Episode-per-Lesson Strategy

### Verified Curriculum Gaps (from inspecting all 36 lessons and 32 episode JSONs)

1. **Missing lessons (no episode at all):**
   - **HSK 1:** L1 `hsk1-first-connections`, L2 `hsk1-people-and-places`, L11 `hsk1-getting-around` (3 missing). Meanwhile L3 `hsk1-cafe-and-numbers` has 2 episodes (`hsk1-cafe` and `hsk1-cafe-order`).
   - **HSK 2:** All 12 lessons have 1 episode (good structural coverage), though filenames/order are messy (`hsk2-03-before-class` maps to L4; `hsk2-08-an-afternoon-plan` maps to L10; `hsk2-09-a-small-surprise` maps to L11).
   - **HSK 3 drafts:** L3 `hsk3-a-table-that-welcomes` and L10 `hsk3-remember-a-day-together` have **no episode**.

2. **Linked ≠ Covered (severe vocab & goal gaps inside existing episodes):**
   - **HSK 1 L4 (`hsk1-dates-and-time` → `hsk1-tea-time.json`)**: Only **6/16 (38%)** of lesson words appear. Misses `现在`, `年`, `月`, `号`, `昨天`, `时候`, `来`, `七`, `八`, `九`. Completely omits Lesson Goal 2 (*"Order dates from largest unit to smallest: 年 → 月 → 号 → 星期"*) and Goal 1's `现在几点` + `两点`.
   - **HSK 1 L6 (`hsk1-around-the-neighborhood` → `hsk1-school-visit.json`)**: **8/18 (44%)** of words. Misses all interior/object spatial words (`上`, `下`, `里`, `桌子`, `椅子`, `书`, `电脑`, `本`, `医院`).
   - **HSK 1 L9 (`hsk1-daily-routine` → `hsk1-afternoon-call.json`)**: **6/16 (38%)** of words. Misses `上午`, `晚上`, `睡觉`, `电视`, `回`, `住`, `北京`, `等`, `坐`, `休息`.
   - **HSK 1 L12 (`hsk1-completed-days` → `hsk1-station-call.json`)**: Only **4/16 (25%)** of words. Misses `没` (the entire Lesson Goal 2: *"Negate past events with 没 / 没有 and always drop 了"*!), plus `听见`, `生病`, `吃药`, `问`, `回答`, `知道`, `帮助`, `准备`, `觉得`, `意思`.
   - **HSK 2 L10 (`hsk2-changing-skies` → `hsk2-08-an-afternoon-plan.json`)**: Misses Lesson Goal 2 (`着` continuing state — **0 occurrences**) and half of Goal 3 (`会` prediction — **0 occurrences**), plus `晴`, `雪`, `一定`, and all color words (`白`, `黑`, `红`, `颜色`).
   - **HSK 2 L11 (`hsk2-gifts-and-messages` → `hsk2-09-a-small-surprise.json`)**: **7/16 (44%)** of words; misses `手表`, `手机`, `错`, `笑`, `真`, `它`, `报纸`, `懂`, `到`.
   - **HSK 3 drafts**: Because drafts are only 8 turns / 103–180 hanzi while HSK 3 lessons teach **23–39 words each**, coverage collapses to **18%–58%** (`hsk3-08-airport-bag` covers only **7/39 = 18%** of L9; `hsk3-05-missing-key` covers **7/29 = 24%** of L6; `hsk3-04-feeling-better` covers **8/26 = 31%** of L5).

### Recommendation: One Episode per Lesson vs. Multiple Variations
**Do NOT try to cram 30–39 words into one 8-turn dialogue** (that creates unnatural textbook soup), and **do NOT multiply the library by 3x immediately** (free-tier TTS quota would take weeks).

**Recommended architecture:**
- **1 core episode per lesson** (12 per HSK level = 36 total), sized to Section 2's targets, designed to hit **100% of that lesson's stated communication goals and grammar patterns** and **60–75% of its core vocabulary** (with the remaining 25–40% explicitly scheduled for **recycling in the next 1–2 episodes** so every word appears in authentic audio within a 3-lesson window).
- **1 unit-review / spiral episode per 4-lesson unit** (3 per HSK level = 9 total, built *after* the 12 core episodes) that deliberately recycles the leftover vocabulary and mixes 2–3 earlier grammar structures in a fresh scenario.
- **Keep `preListen` strictly near zero** for core episodes: if a core episode needs 2–3 `preListen` glosses (like `hsk2-04-at-the-station` needing 3), the script is leaking untaught grammar too early.

---

## 5. Measuring Real Improvement (Without Lying About Tone Assessment)

Right now, `ListeningAttempt` (`prisma/schema.prisma`) only stores `firstAnswers`, `nextQuestion`, `correctCount`, `questionCount`, and `completedAt`. Worse, a learner can click `"Ready for the questions"` before hearing the recording (`app/learn/hsk/listening/practice.tsx`), so `correctCount` doesn't even prove they listened.

**Proposal — Track 4 distinct dimensions** (extend `ListeningAttempt` or add a lightweight `ListeningPracticeEvent` / JSON metrics column):

1. **Independent Comprehension** *(what they understood unaided)*
   - `firstPassPlayedRatio` (did they actually play ≥80% of the track at `1.0x` before answering?)
   - `firstAnswers` accuracy at `1.0x` with transcript hidden (`layer === 0`) — split by question type (gist / detail / inference).
   - **Why separate:** A 3/3 after replaying at `0.8x` with pinyin is *not* the same as 3/3 on a cold `1.0x` listen.
2. **Assisted Practice** *(how much scaffolding they needed to repair gaps)*
   - `clueReplaysCount`, `slowModeUsed`, `maxTranscriptLayerUsed` (0–3), and whether missed items were corrected after clue replay.
   - **Improvement signal:** Over time, `maxTranscriptLayerUsed` and `clueReplaysCount` should trend downward even as episodes get longer and faster.
3. **Speaking Participation** *(effort & active output, NOT graded pronunciation)*
   - `shadowedLinesCount`, `rolePlayCompleted` (which role, with/without script peek), `recordedTurnsCount`, `transferAttempted`.
   - **Critical honesty rule:** Do **not** run Web Speech API (`SpeechRecognition`) and display a "92% pronunciation score" or "tone accuracy badge." Browser ASR normalizes tones via language-model context, penalizes accents unevenly, and fails silently on short Mandarin phrases. If ASR is ever used optionally, label it strictly as **"intelligibility / phrase check"** — never pronunciation or tone grading.
4. **Demonstrated Ability** *(transfer & retention)*
   - **Delayed transfer check**: 2–7 days later (or in the unit checkpoint / next episode's warm-up), give a **1-clip novel scenario** testing the same grammar/vocab without transcript.
   - **Self-assessed speaking rubric** on Stage 5 recordings (3 concrete binary checks: *"Did I answer the question?", "Did I use the target pattern?", "Did my rhythm match the model?"*), paired with side-by-side playback.

---

## 6. What You Can Build Right Now with Zero Paid Services

Before spending money on paid APIs (or regenerating a single audio file), you can deliver a major upgrade using your **existing 22 published episodes, existing 170+ line MP3s, browser APIs, and existing Postgres/Next.js stack**:

1. **Upgrade the player in `app/learn/hsk/listening/practice.tsx`** (0 audio cost):
   - Add `0.8x / 1.0x` playback speed (reuse the pattern from `components/exam/AudioPromptPlayer.tsx`).
   - Add keyboard shortcuts (`Space` play/pause, `R` replay active line, `←/→` previous/next line) and an A–B / loop-line toggle.
   - Add a **listening-gate guard**: disable or warn on `"Ready for the questions"` until the user has played the audio (with an override link `"Skip to questions"` logged as `skippedAudio: true`).
2. **Reuse existing course UI components** (0 backend cost):
   - Bring `toneColors`, `RubyText`, and click-to-save words (`SavedCourseWord`) from `components/learn/steps/Conversation.tsx` into the Listening Lab transcript review.
   - Build **Role-Play Mode** directly on top of existing `lineAudioUrls`: play Lin's line MP3 → auto-pause for `1.3 × Chen's line duration` with a countdown ring and optional script peek → advance to next Lin line. This works today on all 22 published episodes.
3. **Browser-native local voice recorder (`MediaRecorder` + `URL.createObjectURL`)** (0 server storage, 0 API cost):
   - Let learners record their echo, role-play turn, or Stage 5 response locally in memory (never uploaded to Cloudinary/DB), then click **Compare** to play `[Native line] → [Your recording]` back-to-back.
   - Clear privacy copy: recordings stay in the browser tab and are discarded on reload.
4. **Add Stage 5 Transfer Micro-Tasks using existing audio assets or short text-prompted speaking**:
   - Even before generating new audio for Stage 5, add a **guided speaking prompt** + **3-item self-check rubric** + **reusable model audio** (or reuse existing Azure course sentence audio from `content/course/hsk-*/audio-manifest.json` where applicable).
5. **Fix question leaks & expand questions on existing episodes** (0 audio cost):
   - Rewriting weak questions (like `hsk2-06-at-the-shop` Q1) only changes `contentVersion` — no audio regeneration needed.

---

## 7. Improving the Gemini Generation & Splitting Workflow (Free-Tier Safe)

Inspecting `scripts/generate-listening-pilot.mjs`, `scripts/split-listening-audio.mjs`, and `tmp/listening/generation-checkpoint.json` reveals 5 concrete workflow weaknesses to fix **before** generating any new or redesigned episodes:

1. **Preserve existing recordings with versioned IDs instead of colliding on `tmp/listening/<id>.wav`**:
   - Currently `scripts/generate-listening-pilot.mjs` writes to `tmp/listening/${id}.wav` and throws if a different hash exists.
   - **Fix:** Add an optional `revision` or `take` suffix (e.g., `hsk1-tea-time-v2.wav` or `tmp/listening/archive/`) so old vs. new takes can be A/B compared and rolled back without ever deleting or overwriting a working WAV or Cloudinary URL.
2. **Pre-flight script validator BEFORE spending a single free-tier request**:
   - In `tmp/listening/generation-checkpoint.json`, 1 extra `gemini-3.8-flash-tts` request was spent regenerating `hsk1-fruit-order` and 2 supplemental requests for HSK 2. With only **10 requests/model/day** (20/day total across `gemini-3.8-flash-tts` + `gemini-3.8-flash-lite-tts`), every wasted take hurts.
   - **Fix:** Add a read-only pre-flight script (`scripts/validate-listening-draft.mjs`) that blocks generation unless:
     - Hanzi count falls in the level's target band (prevents HSK 3 drafts being 103 hanzi when targeting 75s).
     - Cumulative lesson vocab/character check passes (every word is taught ≤ prerequisite lesson, or explicitly listed in `preListen` with max 2 items).
     - Linked lesson's target grammar markers and ≥60% of its vocab appear.
     - No question answer leaks in the episode title, and every `question.line` points to the exact turn containing the evidence.
3. **Tune the Gemini style prompt by level (currently one-size-fits-all)**:
   - `scripts/generate-listening-pilot.mjs` sends the exact same `style` string for HSK 1, 2, and 3 (`"Speak natural standard Mandarin at a calm, clear learner-friendly conversational pace. Briefly pause between speakers."`).
   - **Fix:** Parameterize `style` by `trackId`:
     - `hsk-1`: clear, unhurried, ~0.4–0.5s pause between turns, crisp tone contours.
     - `hsk-2`: warm everyday conversational pace, natural turn-taking (~0.3s pause).
     - `hsk-3`: natural everyday Mandarin speed with expressive intonation and quick turn-taking (~0.2s pause).
4. **Automate post-generation audit + Whisper alignment + silence-pad check in one local pipeline**:
   - Currently alignment (`-audit.json`, `-alignment.json`), mastering (`loudnorm I=-18:TP=-1.5:LRA=7`), and splitting (`scripts/split-listening-audio.mjs`) are separate manual steps.
   - **Fix:** Chain local post-processing automatically *after* a WAV lands (zero API calls):
     1. Run local Whisper word-timestamp alignment → auto-flag any missing/extra/garbled hanzi (like the omitted turn caught in `hsk1-fruit-order`).
     2. Snap cut boundaries to the lowest-RMS point in a ±80ms window around each turn onset so clips never clip initial consonants (`j/q/x/ch/sh`) or bleed the previous speaker's tail.
     3. Validate that `ffprobe` duration matches the target band and every split clip has non-zero RMS (`volumedetect`) before touching `audio-manifest.json`.
5. **Quota hygiene**:
   - Keep the 22s inter-request pacing and 10/model/Pacific-day cap in `scripts/generate-listening-pilot.mjs`, and add a `--dry-run` flag that prints the exact request count, remaining daily budget per model, and pre-flight validation report before dispatching.

---

## 8. Two Concrete Redesigns (Grounded in Actual Lessons)

### Redesign A — HSK 1, Lesson 4: `hsk1-dates-and-time` (*Clock times & meetup days*)
- **Current episode:** `content/listening/hsk1-tea-time.json` — 6 turns, 61 hanzi, **22.6s**, 2 English MCQs, 6/16 (38%) lesson vocab, **misses Goal 2 (dates `年/月/号/星期`) and `现在几点` / `两点`**.
- **Proposed episode:** `"Making plans for May"` (`hsk1-dates-meetup-v2`)
  - **Target:** 10 turns, ~122 hanzi, **~42–46s** recording (~2.8 hanzi/s), **7–9 min** total practice.
  - **Syllabus discipline:** 100% cumulative HSK 1 L1–L4 vocabulary only (0 `preListen` needed). Hits **15/16 (94%)** of L4 words (`现在, 点, 分, 月, 号, 星期, 昨天, 时候, 去, 来, 见面, 六, 七, 八, 九` — only `年` deferred to a later date recap) and **all 3 lesson goals** (`现在几点` + `两点` + `分`; `五月八号星期六`; time before verb with `去/来/见面`), while recycling L1–L3 (`喝茶`, `朋友`, `中国`, `谢谢`, `明天`).

*Authoring note:* During drafting, words like `怎么` (L8) and `上午` (L9) initially slipped in — another reason the automated cumulative-vocab pre-flight linter in Section 7 is essential before TTS generation.

**Dialogue Structure (10 turns, clean L1–L4 vocabulary):**
1. **Lin:** 你好！现在几点？ *(Hi! What time is it now?)*
2. **Chen:** 现在两点十分。今天是五月六号吗？ *(It's 2:10 now. Is today May 6th?)*
3. **Lin:** 不是，昨天是五月六号，今天是五月七号，星期五。 *(No, yesterday was May 6th; today is May 7th, Friday.)*
4. **Chen:** 哦，明天是五月八号，星期六！我们明天见面，好吗？ *(Oh, tomorrow is May 8th, Saturday! Shall we meet tomorrow?)*
5. **Lin:** 对不起，明天我不去。五月九号星期天，好吗？ *(Sorry, I'm not going tomorrow. How about Sunday, May 9th?)*
6. **Chen:** 好，星期天见！你什么时候来？ *(Okay, see you Sunday! When are you coming?)*
7. **Lin:** 我三点来喝茶，好吗？ *(I'll come at 3:00 for tea, okay?)*
8. **Chen:** 三点二十分，好吗？我的中国朋友也来。 *(How about 3:20? My Chinese friend is coming too.)*
9. **Lin:** 太好了！五月九号星期天，三点二十分见面。 *(Great! Meet on Sunday, May 9th at 3:20.)*
10. **Chen:** 好，星期天见！再见！ *(Okay, see you Sunday! Bye!)*

**Listening Questions (3 questions, zero title leaks):**
1. *(Detail — current time)* What time is it during the call? — `2:00` / **`2:10`** / `3:20` *(clue: line 2)*
2. *(Date tracking — rejects distractor)* What date do they finally agree to meet? — `May 7th (Friday)` / `May 8th (Saturday)` / **`May 9th (Sunday)`** *(clue: lines 5 & 9)*
3. *(Inference / extra detail)* Who else will be there on Sunday? — `Lin's teacher` / **`Chen's Chinese friend`** / `No one else` *(clue: line 8)*

**Speaking Tasks (Stages 3–5):**
- **Chunk shadowing (3 clips):** `现在两点十分` (3rd+3rd tone sandhi on `两点`), `今天是五月七号，星期五` (big-to-small date order), `三点二十分见面` (time before verb).
- **Role-play:** Take **Chen's** role (turns 2, 4, 6, 8, 10) with Hanzi + Pinyin visible on pass 1, then English-only prompts on pass 2.
- **Later Transfer Activity (New Situation — e.g., 2 days later or end-of-session):**
  - *Audio prompt (Lin, 1 line):* `你好！现在八点。我们星期六七点去喝茶，好吗？`
  - *Learner task:* Record a 2-sentence reply saying **you can't go Saturday**, and **propose Sunday, May 9th at 2:30 (两点三十分)**.
  - *Self-check rubric:* `[ ] Used 不去 or 对不起` · `[ ] Said date largest → smallest (五月九号星期天)` · `[ ] Said 两点 (not 二点) before the verb`.

---

### Redesign B — HSK 2, Lesson 10: `hsk2-changing-skies` (*When plans change*)
- **Current episode:** `content/listening/hsk2-08-an-afternoon-plan.json` — 8 turns, 175 hanzi, **44.4s**, 3 English MCQs, **misses Goal 2 (`着` continuing state = 0x), half of Goal 3 (`会` prediction = 0x), and `晴/雪/一定/白/黑/红/颜色`**.
- **Proposed episode:** `"Changing plans before heading out"` (`hsk2-10-changing-skies-v2`)
  - **Target:** 14 turns, ~295 hanzi, **~78–85s** recording (~3.6 hanzi/s), **12–14 min** total practice.
  - **Coverage:** Hits **14/16 (88%)** of L10 words (`虽然, 但是, 晴, 阴, 可能, 着, 白, 黑, 红, 颜色, 穿, 风, 雨伞, 一定` — leaving only `雪` for the unit review) and **all 5 L10 grammar points** (`虽然…但是…`, `着` continuing state, `可能`, `会` vs `要`, `不是…吗`), while recycling HSK 2 L5–L9 (`离…近`, `比`, `有点儿`, `身体不舒服`, `先…再…`).

*Authoring note:* During drafting, HSK 3 words like `薄`, `把`, `关`, and `如果` initially appeared and were replaced with HSK 1–2 equivalents — again confirming the need for a cumulative-lexicon linter prior to TTS generation.

**Dialogue Structure (14 turns — 3-beat arc: check weather → choose outfit/umbrella with `着` + colors → revise plan with `虽然…但是…` + `会/可能/一定`):**
1. **Lin:** 你不是说今天下午想去公园跑步吗？你看看外面，天已经阴了。
2. **Chen:** 早上还是晴天呢！虽然现在有点儿风，但是应该不会下大雨吧？
3. **Lin:** 不一定。天气说下午可能会下雨，风也会比上午大一点儿。
4. **Chen:** 哎呀，我都穿着跑步的衣服了。你看，我穿着这件白色的衣服，冷不冷？
5. **Lin:** 白色的好看，但是风大的时候穿太冷了。你不是有一件黑色的吗？
6. **Chen:** 对，那件黑色的在门旁边。那我穿那件黑色的吧，红的那个颜色太亮了。 *(or keep strictly HSK 2: `对，那件黑色的在门旁边。那我穿那件黑色的吧，我也有一件红色的，但是黑色的更好。`)*
7. **Lin:** 你昨天不是说身体有点儿不舒服吗？今天风这么大，别出去跑了。
8. **Chen:** 昨天只是睡得少，今天休息好了。虽然不能跑步，但是我还是想出去买点儿牛奶。
9. **Lin:** 商店离这儿很近，走路十分钟就到。不过你一定要拿着雨伞。
10. **Chen:** 家里有两个雨伞，一个红的，一个黑的。我拿哪个？
11. **Lin:** 拿红的吧，那个比黑的大一点儿。门开着吗？
12. **Chen:** 门没开着。你先在家看电影，我买完牛奶就回来。
13. **Lin:** 好，要是外面下雨了，你就在商店旁边等一下，给我打电话。
14. **Chen:** 没问题！我拿着红雨伞，一会儿一定回来。

**Listening Questions (4 questions — including 1 Chinese-option item for late HSK 2):**
1. *(Weather shift & prediction)* How has the weather changed since the morning? — `It is sunny now` / **`It turned overcast and may rain with stronger wind`** / `It has already been snowing` *(clue: lines 1–3)*
2. *(Continuing state `着` + color tracking)* Which item will Chen take to the shop? — `The white shirt and black umbrella` / **`The black jacket and red umbrella`** / `The red shirt and black umbrella` *(clue: lines 6, 10–11)*
3. *(Reason / concession)* Why do they cancel the run? — `Chen is still sick from yesterday` / **`It is windy and may rain, and Lin worries about Chen's health`** / `The park is too far away` *(clue: lines 7–8)*
4. *(Chinese comprehension check — late HSK 2)* 下雨的时候，Lin 让 Chen 做什么？ — `A. 马上跑步回家` / **`B. 在商店旁边等一下，给她打电话`** / `C. 去买一个新雨伞` *(clue: line 13)*

**Speaking Tasks (Stages 3–5):**
- **Chunk shadowing (4 clips):** `虽然现在有点儿风，但是…` · `天气说下午可能会下雨` · `你一定要拿着雨伞` · `那个比黑的大一点儿`.
- **Role-play:** Learner plays **Lin** (giving advice and warning about the weather) using **intent-only prompts** (e.g., *"Remind Chen they said they didn't feel well yesterday and advise them not to run"*), with a "Peek Hanzi" button that logs assisted usage.
- **Later Transfer Activity (New Situation):**
  - *Audio prompt (Chen, 2 lines):* `今天虽然有点儿阴，但是我很想去火车站旁边那家新饭馆吃饭。我穿着白衣服，不用拿雨伞了吧？`
  - *Learner task:* Record a 2–3 sentence voice reply: **(1)** predict what might happen with the weather (`可能`/`会`), **(2)** tell Chen what to wear/carry (`穿`/`拿着` + a color), and **(3)** suggest a backup plan using `虽然…但是…`.
  - *Self-check rubric:* `[ ] Used 虽然…但是…` · `[ ] Used 可能 or 会 for weather` · `[ ] Used 着 (穿着/拿着) for continuing state` · `[ ] Compared rhythm with model reply`.

---

## 9. Prioritized Plan & Small Pilot

### Essential Next (Do First — Highest ROI, Zero Paid Services)
1. **Upgrade the Listening Lab player & learning loop** in `app/learn/hsk/listening/practice.tsx`:
   - Add `0.8x / 1.0x` speed control, line-loop button, listening-gate warning, and click-to-save words (`SavedCourseWord`).
   - Add **Role-Play Mode** (using existing `lineAudioUrls` + timed response pauses) and **local `MediaRecorder` record-and-compare** (browser-only, zero server storage).
   - Separate **Listening Check** from **Speaking Studio** on the episode page.
2. **Fix measurement in DB + API** (`prisma/schema.prisma`, `app/api/learn/listening/route.ts`):
   - Record `independentScore` (cold `1.0x`, no transcript), `assistanceMeta` (clue replays, slow mode, max transcript layer), and `speakingMeta` (lines shadowed, role-play completed, transfer recorded).
3. **Fix glaring content bugs on existing episodes (zero audio cost)**:
   - Patch title-leaking MCQs (starting with `hsk2-06-at-the-shop` Q1) and fix episode-to-lesson ordering/labeling in `lib/listening-curriculum.ts`.
4. **Build the pre-flight validator + versioned audio pipeline** (`scripts/validate-listening-draft.mjs` + `--revision` support in `scripts/generate-listening-pilot.mjs`) **before** touching Gemini TTS quota again.

### Useful Later (Phase 2 — After Pilot Validation)
1. **Expand & backfill missing lessons** in priority order:
   - Fill HSK 1's 3 missing lessons (L1, L2, L11) and replace the 4 weakest HSK 1 episodes (`hsk1-cafe`, `hsk1-tea-time`, `hsk1-afternoon-call`, `hsk1-station-call`).
   - Rewrite the 10 HSK 3 drafts (`content/listening/drafts/hsk3-*.json`) to actual HSK 3 length (320–550 hanzi, 14–18 turns) and add the 2 missing HSK 3 lessons (L3, L10) **before** generating any HSK 3 audio.
2. **Add delayed transfer warm-ups** (1 short novel clip at the start of Episode N+2 recycling Episode N's grammar).
3. **Add 3 unit-review spiral episodes per HSK level** to catch leftover vocabulary.
4. **Add optional 3rd voice** in late HSK 2 / HSK 3 so learners don't overfit to only Lin (Fola) and Chen (Puck).

### Unnecessary for Now (Skip / Defer)
- **Paid pronunciation/tone-scoring APIs** (Azure Pronunciation Assessment, SpeechSuper, etc.): premature cost and maintenance before validating whether learners even complete Role-Play and local Record-and-Compare.
- **Browser `SpeechRecognition` "tone grading"**: pedagogically misleading for Mandarin tones; do not ship a fake accuracy percentage.
- **Server-side storage of learner voice recordings**: adds Cloudinary/S3 cost, privacy/GDPR overhead, and moderation risk with little learner benefit over instant local playback.
- **Regenerating all 22 existing episodes at once**: wastes free-tier quota and risks breaking working episodes before the new UI loop is proven.

### Recommended Small Pilot (4 Episodes — Fits in 1 Free-Tier Quota Day)
Before touching the rest of the library, run a **4-episode pilot** (only **4 Gemini TTS requests** total — well inside 1 day of `gemini-3.8-flash-tts` free quota, leaving 6 requests for retakes if Whisper alignment catches an error):
1. **HSK 1 Early:** Redesign **L4 (`hsk1-dates-and-time`)** (`~45s`, 10 turns) — tests whether longer HSK 1 dialogues feel comfortable rather than overwhelming.
2. **HSK 1 Late:** Fill missing **L11 (`hsk1-getting-around`)** or replace **L12 (`hsk1-completed-days`)** (`~60s`, 12 turns) — fixes the worst HSK 1 coverage gap (`25%` vocab, missing `没`).
3. **HSK 2 Late:** Redesign **L10 (`hsk2-changing-skies`)** (`~80s`, 14 turns) — tests multi-grammar HSK 2 density (`着` + `虽然…但是…` + `会/可能`) + Chinese-option Q4.
4. **HSK 3 Early:** Rewrite & generate **L1 (`hsk3-a-plan-worth-making`)** (`~95s`, 14 turns, ~340 hanzi) — proves the HSK 3 pacing/length standard before rewriting the other 11 HSK 3 drafts.

**Pilot evaluation criteria (after 1 week of real dogfooding / learner use):**
- Cold first-listen accuracy lands in the **60–80%** sweet spot (not 95% too easy, not <40% frustrating).
- Learners actually use **Role-Play** and **Record-and-Compare** without dropping off after Stage 2.
- Average episode session time hits **7–14 minutes** without feeling padded, and Whisper alignment passes on ≥75% of first takes.
