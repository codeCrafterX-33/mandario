# HSK 3 Listening Lab pilot

The first HSK 3 scene is **Ready for the mountain** (`hsk3-01-weekend-plan`), linked to lesson 1, **A plan worth making**. It is registered in the local Listening Lab at `/learn/hsk/listening?track=hsk-3`. Episode 2 has since been completed; see [its release evidence](listening-hsk3-library.md). The other eight original drafts need expansion, and lessons 3 and 10 still need their own episodes before the core sequence is complete.

## Content review

The original 8-turn, 103-character draft is now 16 alternating turns and 399 Chinese characters. Unfinished homework changes the day, prepared water removes a shopping errand, and the forecast changes the return plan. An earlier navigation problem explains the map check. Three clock times distinguish leaving home, meeting and departure; the final turn confirms preparation order.

Five questions cover the changed day, water allocation, forecast-based reasoning, final meeting arrangements and an action before the evening call. The meeting question uses Chinese options. Each question points to a supporting turn, and every turn has a custom role-play intent cue, Chinese, pinyin and English.

All four lesson grammar targets occur with their intended meaning: verb + 好; 一张地图也没带 and 一点儿也不想; responsive 那; and 出门以前，先… for action order. The scene recycles HSK 1–2 forecasts, experience, sequencing and duration. It avoids later-lesson 跟 and 楼下, the untaught measure word 座, and 来得及.

The validator is a review aid rather than a lexical parser. Its remaining character warnings concern 可是/可以, 晴天, 舒服 (already in the HSK 2 lesson 9 dialogue), 不用, 午饭, 车站, 以后 and 打个电话. 午饭 combines familiar meal words; 车站 generalizes the previously taught 火车站. 不用 is the fixed expression “do not need to”; 以后 is the temporal counterpart to 以前. These were reviewed as recycled or transparent language, without claiming exact headword coverage. Pinyin includes contextual 得 (děi), neutral 舒服 (shū fu), and 一直 (yì zhí).

## Recording and publication

The selected source is `tmp/listening/takes/hsk3-01-weekend-plan/hsk3-pilot-v3.wav`, with its adjacent request/hash sidecar, audit, alignment and cut evidence. The 100.63-second recording uses the approved free-tier `gemini-3.8-flash-lite-tts` model with Fola for Lin and Puck for Chen. Two earlier Flash TTS takes and their evidence are preserved locally; they were superseded after transcription checks. One sandbox network failure was also conservatively counted in the checkpoint. No billing was enabled.

The second request used an intermediate ready-file staging copy rather than the revised draft. Before the third request, that copy was moved out of the content directory. The final JSON’s Chinese turns were compared with the actual third-request sidecar. The remaining duplicate draft was removed when this episode was registered.

Local Whisper small (CPU/int8 through faster-whisper) found all 16 turns, with 98.7% full-script character similarity. Every exported clip decoded, contained speech, and was transcribed independently. Reviewed word-time alignment was snapped to nearby quiet boundaries; no cuts were inferred from uniform durations. The full MP3 and 16 line MP3s use the existing loudness, timestamp-reset and fade pipeline.

Transcription is automated evidence, not human pronunciation certification. The short line 9 phrase 在家吃 was rendered as 再加持 by the recognizer; the complete turn and its return-time detail were retained, and no question tests this phrase. The audit also records minor homophone/orthographic differences such as 天气/天啟. A human listening pass remains useful before scaling this pilot into a full level.

All 17 selected audio URLs are HTTPS assets in the dedicated listening Cloudinary account under `mandario/listening/hsk-3`; every URL returned successfully. Scoped database publishing synced these 17 audio rows and the linked lesson. Postgres readback confirmed every URL and the lesson’s listening episode attachment. Other dirty HSK 3 lessons were excluded from this sync.

HSK 3 is now selectable in the Listening Lab. HSK 1–2 retain their existing episode identities. The library banners showed 29 available episodes at this pilot milestone (30 after episode 2). Application code remains local and uncommitted; no application deployment or final curriculum backup ZIP was performed.

## Verification

Typecheck passed. Full suite: 199/199 passed. The course-audio count check now excludes separate `dialogue:` entries while still checking every original course clip. New checks cover level selection and manifest resolution, the HSK 3 lesson attachment, question evidence and sustained dialogue length. Existing checks cover immutable first answers, playback measurement, account scoping, retry behavior and line audibility.

Signed-in Chrome verified the HSK 3 tab, full 100.63-second playback, the 80% listening gate, all five questions, account-save confirmation, the completed 5/5 result, Guided Review, a late line replay through its 5.006-second duration, reload restoring completion, and direct Speaking Studio access. This was a scripted functional check, not evidence of learner proficiency. Real microphone and mobile/Safari recording remain device checks.

The browser check exposed a pre-existing conditional-mount bug in the line player: the replay handler returned while its audio ref was null. The replay bar now stays mounted with the existing hidden styling until selected. Typecheck and all 199 tests passed again after this correction.
