# Curated isolated tone recordings
The tone drill compares curated recordings, not whatever subsequently becomes a lesson's default. Keep all eight isolates tied to their original track, lesson, reading and sense. A transport alias for identical audio is not the same as a new take.

On 2026-12-19 the existing 七 qī / 气 qì pair was verified again. In source commit `bf4e5581dbbc30ded95d74c917952b16fd056c7d`, the exact pinned, versioned Cloudinary recording for 气 is the HSK1 female course manifest entry and lesson 10 teaches qì “air, breath.” Commit `29832f7d8f4b2329f597c953258a5a1f0f025e74` replaced the **course default**, not the drill’s selected reference. Both full public recordings returned decodable MP3s; their exact SHA-256 values are in `tests/fixtures/tone-contrast-source.json`.

- The existing pinned 气 recording is 0.804 s with a clear falling pitch, approximately 400→216 Hz on the analyzed voiced frames.
- The newer course 气 recording is 1.115 s with a different falling contour, approximately 242→142 Hz. It is not byte-identical or an alias of the pin.
- The corresponding 七 qī is the existing HSK1 lesson 4 isolate and has a level pitch; its Cloudinary and migrated R2 bodies are byte-identical.
- The seven unaffected drill references match the current manifests, and every existing full drill recording was decodable. No drill or course audio was moved, replaced, or re-synthesized.

The offline test locks the curated receipt to the exact track, lesson, character and reading, verifies the complete isolated-pair roster, and requires re-verification if either reviewed reference changes. The checksums document full-byte media verified independently of the test; the test does not depend on external playback availability.
