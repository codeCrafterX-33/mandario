# HSK 2 Lesson 2 vocabulary illustrations

Twelve original illustrations covering all 15 vocabulary cards in Lesson 2, generated using the built-in image-generation tool. No textbook artwork or stock illustrations were used.

## Prompt set

Shared art direction: one standalone square educational vocabulary illustration for Mandario; sophisticated warm editorial gouache with colored-pencil edges and subtle textured ivory parchment; realistic natural adult anatomy; friendly adult-learning aesthetic; muted jade `#6c8978`, dusty coral `#cc7964`, ivory `#f5efe3`, warm ink details. A single action centered and readable at 150px, with generous margins and minimal setting. No text, labels, letters, numbers, logos, watermarks, border or collage.

Subject prompts:

- `running.webp` — An adult Chinese woman jogging on a park path, bent elbows, one foot lifted, forward stride, muted jade tracksuit and coral trainers; one understated plant.
- `swimming.webp` — An adult Chinese man swimming freestyle in a jade-blue pool, viewed at water level, face turned for a breath, one arm forward and the other making a stroke; swimming cap and coral goggles.
- `basketball.webp` — An adult Chinese man dribbling a recognizable orange basketball, full athletic stance, jade jersey and shorts, coral trainers; small hoop in the background.
- `football.webp` — An adult Chinese woman kicking a black-and-white football toward a small goal, one foot planted; jade kit and coral socks/trainers.
- `singing.webp` — An adult Chinese woman singing into an unbranded microphone, mouth visibly open mid-song, eyes softly closed, expressive free hand; jade blouse and coral scarf. No musical-note symbols.
- `dancing.webp` — An adult Chinese man dancing, one arm raised, the other extended, torso turned, knee lifted and foot pointed; coral shirt, jade trousers and plain dance shoes. No sports equipment or microphone.

Full-resolution PNG originals remain in `/Users/codecrafterx/.codex/generated_images/01a239f8-4362-7692-8231-344d068edf60/`. The twelve selected WebPs are saved in `public/images/mandario/course/hsk-2/`.

## Compression and delivery

Images were resized to 640 × 640 using the installed Sharp library, then encoded as WebP with `quality: 84`, `effort: 6`, `smartSubsample: true`, with metadata stripped by default. Running was visually compared at quality 84 and 90 before selecting 84. At the rendered 168px card size, 640px also provides enough resolution for high-density displays.

| Asset | PNG bytes | Uploaded WebP bytes |
| --- | ---: | ---: |
| Running | 2,446,361 | 26,672 |
| Swimming | 2,784,684 | 53,154 |
| Basketball | 2,628,654 | 37,532 |
| Football | 2,983,548 | 68,194 |
| Singing | 2,742,745 | 42,630 |
| Dancing | 2,463,649 | 23,182 |
| Total | 16,049,641 | 251,364 |

Only compressed WebPs were uploaded to Cloudinary. Public IDs include a content hash, so re-running publication is safe and later replacements receive new URLs. `LessonWord.image` contains the versioned HTTPS URL and descriptive alt text; other lesson words need no image.

The card reserves image space before reveal and requests the image only when the meaning side is opened. No pictures are rendered in the pinyin drill. The pre-optimized images are served directly; no second lossy transformation is requested.

Publishing:

```sh
PATH="/Users/codecrafterx/.nvm/versions/node/v22.23.2/bin:$PATH" npm run course:publish-images -- --track=hsk-2
PATH="/Users/codecrafterx/.nvm/versions/node/v22.23.2/bin:$PATH" npm run course:publish-db -- --track=hsk-2
```

The image publisher rejects non-WebP assets, track-folder escapes, images over 640px, or files over 150KB. Tests require an image on all 15 cards, context sentences for abstract words, at most 100KB per image, and less than 750KB of unique images in total. They also verify the CDN URL hashes match the local files.

Verification: all six CDN files returned HTTP 200 as WebP at 640 × 640 and totaled exactly 251,364 bytes. Database readback matched all six image URLs. Browser checks confirmed no illustration elements before reveal, all six loaded after reveal, and none in the pinyin drill. The same lesson’s degree-complement pinyin labels were corrected to neutral `de`. No audio text changed.

## Full lesson expansion

Six additional original images use the same shared prompt art direction and the built-in image-generation tool:

- `playing.webp`: two friends enjoying a simple unmarked wooden board game; clear casual play, no gambling or study materials.
- `together.webp`: two friends jogging side by side at the same relaxed pace, looking at one another and sharing the activity rather than racing.
- `slow.webp`: a man taking small, unhurried steps alongside a tortoise on a park path.
- `opinion.webp`: a woman thoughtfully tasting tea and considering her personal impression of its flavour, without text or thought bubbles.
- `happy.webp`: a woman laughing with genuine joy, eyes crinkled, open smile and hands gently clasped.
- `suggestion.webp`: a woman inviting a friend to enter a park with a gentle open-hand gesture; the friend accepts willingly.

All six retain the square, warm editorial gouache / colored-pencil treatment, jade/coral/ivory palette, realistic anatomy, minimal backgrounds and no text, labels, logos or watermarks. The source PNGs remain in the same generated-images folder; the selected outputs are 640px quality-84 WebPs in the track's existing image folder.

| New asset | PNG bytes | Uploaded WebP bytes |
| --- | ---: | ---: |
| playing | 2,893,815 | 66,080 |
| together | 2,902,155 | 67,038 |
| slow | 2,951,358 | 65,400 |
| opinion | 3,000,865 | 61,582 |
| happy | 3,021,200 | 68,000 |
| suggestion | 3,027,301 | 72,422 |

All 12 unique WebPs total **651,886 bytes (about 637 KiB)**. The PNG originals total 33,846,335 bytes, so compression saves about **98.1%** before Cloudinary storage and delivery.

运动 reuses the basketball scene, 快 reuses the runner, and 得 reuses the singer. Each has an appropriate example sentence, so there are 15 illustrated cards but only 12 unique files to store and download. The other missing cards receive new scenes and example sentences. Five new sentence recordings are generated and published; existing recordings are reused for the other examples. No UI component or drill behavior needed changing for the expansion.

Final expansion verification: all 15 cards have illustrations, all 12 unique CDN images returned HTTP 200 as WebP, and database readback matched the complete 15-word lesson. Browser checks confirmed all 15 images loaded after reveal and none appeared in the pinyin drill. Authored example pinyin is now passed to the ruby renderer to preserve neutral 得 rather than guessing its pronunciation. Typecheck, 132 tests and production build pass.

## Unit 2 — 2026-12-05

All 65 word cards in Lessons 5–8 now have illustrations and word-specific Chinese/pinyin/English examples. Shared scenes support related abstract words; individual food studies support concrete food nouns. The existing `together.webp` is reused for 高. Images stay on revealed card backs and do not add clues to the pinyin drill.

New prompts use square warm editorial gouache and coloured pencil on textured ivory paper, muted jade and dusty coral, clear adult-friendly forms and generous margins, without text, logos or watermarks:

- `transit`: station in the centre, adjacent office on its left, bus farther left, bicycle on its right; positions match the lesson examples.
- `airport`: traveller holding a boarding ticket, suitcase, aeroplane outside the airport window.
- `hotel`: traveller stepping through an open hotel-room door, suitcase, bed and lamp.
- `ferry`: small passenger boat with adult travellers on calm water.
- `market`: shopper and seller comparing a long jade coat with a shorter coral jacket.
- `dining`: waiter welcoming two adult friends to a restaurant table.
- `egg`: whole egg and halved boiled egg with visible yolk.
- `milk`: glass of milk beside an unlabelled glass bottle.
- `noodles`: bowl of wheat noodles, light broth, chopsticks.
- `lamb`: cooked lamb pieces and a recognizable rib chop in a small bowl.
- `fish`: cooked whole fish on an oval plate with ginger and scallions.
- `watermelon`: whole striped watermelon with a red triangular cut slice.
- `coffee`: black coffee in a ceramic cup, saucer, roasted beans.

Compression: Sharp resize to 640×640, WebP quality 84, effort 6, smartSubsample true. Source PNGs remain under `/Users/codecrafterx/.codex/generated_images/01a239f8-4362-7692-8231-344d068edf60/`. Project WebPs are in `public/images/mandario/course/hsk-2/`; lesson JSONs use immutable content-hash Cloudinary HTTPS URLs.

| Asset | Source PNG | Published WebP |
| --- | ---: | ---: |
| transit | 2,839,963 | 52,140 |
| airport | 3,329,496 | 88,826 |
| hotel | 3,107,668 | 74,710 |
| ferry | 3,077,163 | 89,682 |
| market | 3,230,134 | 85,652 |
| dining | 3,168,161 | 82,272 |
| egg | 2,415,992 | 37,328 |
| milk | 2,612,357 | 46,340 |
| noodles | 2,635,380 | 46,886 |
| lamb | 2,920,949 | 70,164 |
| fish | 2,798,845 | 68,914 |
| watermelon | 2,934,852 | 67,788 |
| coffee | 2,674,954 | 46,886 |

Total: **37,745,914 → 857,588 bytes**, saving **97.73%** before upload. Every new image is under 90KB. Automated checks enforce dimensions, format, content hashes, accessible alt text, complete examples, and the per-image/combined budgets.

## Unit 3 — 2026-12-05

Every one of the 63 word cards in Lessons 9–12 has a contextual illustration and original example. Five new assets retain the established square gouache / coloured-pencil ivory, jade and coral style, without labels, logos or watermarks:

- `health`: resting learner, water and unlabelled medicine, with a caring friend.
- `weather`: friends wearing distinct red and black clothes, white snow outside and an umbrella beside the door.
- `gifts`: friends exchanging a birthday watch, with a phone and newspaper on the table.
- `classroom`: learners sharing a story, pencils, notebook and blank calendar.
- `animals`: small ginger cat beside a larger cream dog, matching the size-comparison example.

Assets are stored in `public/images/mandario/course/hsk-2/`; lesson references use content-hash Cloudinary HTTPS URLs. Generated PNG originals remain in the existing generated-images session directory. Sharp settings: 640×640, WebP effort 6, smartSubsample true, quality 84 (classroom quality 82).

| Asset | Original PNG | Published WebP |
| --- | ---: | ---: |
| health | 3,239,441 | 90,166 |
| weather | 3,257,144 | 89,750 |
| gifts | 3,209,197 | 87,980 |
| classroom | 3,299,689 | 90,494 |
| animals | 2,794,717 | 51,808 |

Total: **15,800,188 → 410,198 bytes (97.4% saved)**. All images remain below 100KB. Complete media verification: all 30 HSK 2 image URLs return HTTP 200 as WebP. Revealed-card and recall-drill behavior is unchanged.
