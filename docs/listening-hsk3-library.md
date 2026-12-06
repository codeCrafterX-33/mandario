# HSK 3 episode 2: A change of meeting place

Registered at `/learn/hsk/listening?track=hsk-3&episode=2`, linked to `hsk3-meet-me-by-the-library`. There are now two HSK 3 scenes and 30 episodes across HSK 1–3.

## Content review

The revised scene has 16 alternating Lin/Chen turns, 397 hanzi, Chinese, manually reviewed pinyin and English, five comprehension questions and 16 intent cues. Lin starts at the bank; Chen is delayed by a manager's question. The conversation distinguishes office and meeting locations, walking directions, helping a colleague, the reason to wait outside and a ten-minute wait. Question answers are 0, 1, 2, 1, 0, supported by zero-based lines 1, 5, 9, 11, 12. The title avoids revealing the meeting point.

Grammar includes 来/去 viewpoints, 先…再…然后…, clock times and duration, and rhetorical 能不…吗. Removed untaught 座/以为/借/方便/刚. Structural preflight passed and length is in band. Remaining character warnings concern 结束, 不用, 往右, 一点儿, 中文/学中文, 你们, 里面 and 以后; these were reviewed against cumulative lesson text and familiar compositional expressions. Character coverage is not proof of lexical mastery.

## Recording evidence

Source: `tmp/listening/takes/hsk3-02-library-meeting/hsk3-library-v1.wav`, 96.8 seconds. Generated in one approved free-tier `gemini-3.8-flash-lite-tts` request, with Fola for Lin and Puck for Chen. No billing was enabled. Final Chinese turns match the retained request sidecar exactly. Original WAV, request/hash sidecar, audit, alignment and cut evidence are preserved.

Local faster-whisper small (CPU/int8) recognized all 16 turns with 99.5% full-script character similarity. All 16 exported clips decoded and were independently transcribed. Short-clip differences include 经理/经历, 离/鄰, 坐/做, 儿 omission and traditional-character normalization; the full transcript supports the intended manager and distance phrases. This is automated transcription evidence, not human pronunciation certification. The existing mastering/splitting pipeline normalizes loudness and resets timestamps before fades.

## Publication and verification

All 17 full/line assets are Cloudinary HTTPS URLs in the dedicated listening account; all returned successful HEAD responses. Scoped publishing synced these 17 audio records and only the linked lesson. Postgres readback confirmed exact manifest URLs and the episode attachment. Unrelated lesson 9–12 edits were excluded.

Typecheck passed; full suite passed 200/200. Tests cover both sustained HSK 3 scenes, question evidence, linked lessons, HSK 3 episode 2 routing, manifest resolution and existing listening/attempt behavior.

Signed-in Chrome verified full playback to 96.8 seconds and 100% coverage, the listening gate, all five answers, account-save confirmation, Guided Review, the final line replay to 6.804 seconds, Chinese/English transcript display, completion restored after reload, and Speaking Studio entry. The scripted functional check saved a 5/5 attempt on the active account; it is not a learner-proficiency result. Real microphone capture and mobile/Safari behavior were not tested.

Application changes remain local and uncommitted, not deployed. Eight original drafts need expansion; lessons 3 and 10 still need their own scenes. No final curriculum ZIP was created.
