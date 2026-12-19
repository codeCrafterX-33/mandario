# Supplemental HSK vocabulary

`content/course/supplemental-vocabulary.json` is an append-only list of
reviewed HSK vocabulary not already taught with the same Hanzi and reading.
Keep each entry at its reviewed HSK level and avoid a second card for the same
reading at another level. Pool senses with the same reading when practical; use
separate entries for genuinely different readings. An entry appears in the
general and level vocabulary catalogues, not in a lesson or track deck.

Each entry supplies `hskLevel`, `hanzi`, tone-marked `pinyin`, an original
`english` gloss, `partOfSpeech`, and an `audio` object with its exact `hanzi`
and `pinyin`, stable `recording`, and the verification outcome `reused` or
`generated`. If an example is needed, give original text in `example.hanzi`,
`example.pinyin`, and `example.english`. Append new entries rather than
reordering existing entries. IDs are independent of list position, level,
storage location, and typographic pinyin spacing, but distinguish tones.

Only include a recording after checking the exact word and reading and
listening for pronunciation errors, truncation and unexpected speech. Reuse a
verified same-reading project recording before generating one. Use an existing
stable project Cloudinary MP3 URL or the approved private R2 playback path.
For new private R2 recordings, use the key
`vocabulary/supplemental/<64 lowercase hexadecimal characters>.mp3` and the
URL `/api/audio/vocabulary?key=<percent-encoded key>`. Never put a signed URL
or credential in content. Publication and pronunciation review are distinct
steps; syntactic manifest validation is not evidence of either.

1. Run `npm run vocabulary:sync-supplemental` for local validation.
2. Verify the published audio through the intended application release.
   A new private R2 key needs that release's audio allowlist; do not create
   DB-backed cards before this route serves the assets.
3. With the intended environment configured, run
   `npm run vocabulary:sync-supplemental -- --inspect-db`. This uses a
   read-only transaction, reports a target fingerprint, and rejects conflicts.
4. Once the release and its target are confirmed, use
   `npm run vocabulary:sync-supplemental -- --apply --expect-db=<fingerprint> --app-origin=<HTTPS deployment origin>`.
   The importer checks real MP3 responses before inserting. For newly generated
   content-addressed audio it reads the full response and verifies its digest.
   It does not deploy
   the app, change the schema, update existing rows, archive cards, or modify
   any learner data. Run the read-only inspection again; a successful repeat
   shows zero planned inserts.


Use `--kind=reused` explicitly when pre-existing published media already
resolve on the current app, but new private keys await a release of the
allowlist. The importer retains full-manifest order indices and reports the
subset size. A failed route or a data conflict still aborts the chosen batch;
the importer never automatically skips an error. `--kind=generated` selects
the already reviewed generated subset after the new route is reachable.

A tracked same-origin mini-course MP3 can be reused when its full word, reading
and digest are pinned in `supplemental-static-recordings.json`. The importer
checks the tracked file against the complete hosted bytes, not just its URL.

Publish only a bounded, reviewed MP3 set to private storage with
`node scripts/publish-supplemental-audio.mjs --plan=<file>` (local validation)
and `--inspect-storage` as a read-only target/known-object check. The reviewed
plan supplies an explicit relative source file, full word, pinyin, SHA-256, and
verified disposition. `--apply --expect-storage=<fingerprint>` never overwrites;
it checks the complete object bytes after every conditional upload. Uploading
a private key does not make the previous app release recognize it.
